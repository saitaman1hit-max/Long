"""Download/audit VNHSGE JSON into a review queue; never publish or call AI.

Run with --download to fetch a pinned snapshot, or rerun offline against its cache.
Original files, answer keys, image references and train/test/eval splits are retained.
No question is marked verified and no curriculum mapping is guessed.
"""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import time
import unicodedata
from urllib.parse import quote
from urllib.request import Request, urlopen

REPO = 'Xdao85/VNHSGE'
PREFIX = 'Dataset/VNHSGE-V/JSON format/'
SUBJECTS = {'Mathematics': 'Toán', 'Physics': 'Vật lý', 'Chemistry': 'Hóa học', 'English': 'Tiếng Anh',
            'History': 'Lịch sử', 'Geography': 'Địa lí', 'Biology': 'Sinh học',
            'Literature': 'Ngữ văn', 'CivicEducation': 'Giáo dục công dân'}
SUPPORTED = set(SUBJECTS) - {'Literature', 'CivicEducation'}
LABEL = re.compile(r'(?<!\S)([ABCD])[.)]\s*')


def request(url):
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={'User-Agent': 'Mindclock-dataset-audit'}), timeout=30) as response:
                return response.read()
        except Exception:
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def value(row, *names):
    for name in names:
        if name in row and row[name] is not None:
            return str(row[name]).strip()
    return ''


def split_choices(text):
    labels = list(LABEL.finditer(text))
    if [match[1] for match in labels] != list('ABCD'):
        return None
    prompt = text[:labels[0].start()].strip()
    choices = [text[match.end():labels[i + 1].start() if i < 3 else len(text)].strip() for i, match in enumerate(labels)]
    if not prompt or any(not choice for choice in choices) or len(set(choices)) != 4:
        return None
    return prompt, choices


def image_refs(raw, path, files):
    found, missing = [], []
    for name in [part.strip() for part in raw.split(',') if part.strip()]:
        relative = PurePosixPath(name.replace('\\', '/'))
        # An image path is data; it must stay inside this exam's directory.
        if relative.is_absolute() or '..' in relative.parts or ':' in name:
            missing.append(name)
            continue
        candidate = str(PurePosixPath(path).parent / relative)
        if candidate not in files:
            missing.append(name)
        else:
            found.append(candidate)
    return found, missing


def stage_question(row, path, commit, files):
    split, subject, _ = path[len(PREFIX):].split('/')
    raw_id = value(row, 'ID')
    raw_question = value(row, 'Question', 'Q')
    answer = value(row, 'Choice', 'C').upper()
    explanation = value(row, 'Explanation', 'E')
    parsed = split_choices(raw_question)
    prompt, choices = parsed if parsed else (raw_question, [])
    iq, missing_iq = image_refs(value(row, 'Image_Question', 'IQ'), path, files)
    ia, missing_ia = image_refs(value(row, 'Image_Answer', 'IA', 'IE'), path, files)
    issues = ['curriculum_review_required', 'answer_verification_required']
    if subject not in SUPPORTED:
        issues.append('subject_not_supported')
    if not raw_id:
        issues.append('missing_id')
    if not parsed:
        issues.append('choices_need_review')
    if not re.fullmatch('[ABCD]', answer):
        issues.append('answer_needs_review')
    if not explanation:
        issues.append('missing_explanation')
    if iq:
        issues.append('question_image_required')
    if ia:
        issues.append('explanation_image_required')
    if missing_iq or missing_ia:
        issues.append('image_reference_missing')
    if len(prompt) > 2000 or any(len(choice) > 400 for choice in choices) or len(explanation) > 2000:
        issues.append('exceeds_current_text_limits')
    if re.search(r'\\[a-zA-Z]+|\$[^$]+\$', raw_question):
        issues.append('math_or_formatting_render_required')
    key = path + '#' + raw_id
    return {'id': 'vnh_' + hashlib.sha256(key.encode()).hexdigest()[:32], 'source_id': raw_id,
            'source_path': path, 'source_commit': commit, 'split': split, 'source_subject': subject,
            'subject': SUBJECTS.get(subject, subject), 'kind': 'essay' if subject == 'Literature' else 'mcq',
            'prompt': prompt, 'items': choices, 'answer': answer, 'explanation': explanation,
            'raw_question': raw_question, 'question_images': iq, 'explanation_images': ia,
            'missing_images': missing_iq + missing_ia, 'grade_level': '', 'chapter_id': '', 'skill': '',
            'skill_label': '', 'difficulty': '', 'verified': False, 'review_issues': issues,
            'reference': 'https://github.com/' + REPO + '/blob/' + commit + '/' + quote(path, safe='/')}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path('.data/question-sources/vnhsge'))
    parser.add_argument('--download', action='store_true')
    args = parser.parse_args()
    cache = args.cache.resolve()
    if args.download:
        commit = json.loads(request('https://api.github.com/repos/' + REPO + '/commits/main'))
        tree = json.loads(request('https://api.github.com/repos/' + REPO + '/git/trees/' + commit['commit']['tree']['sha'] + '?recursive=1'))
        if tree.get('truncated'):
            raise ValueError('Incomplete repository tree; refuse to audit a partial snapshot')
        write_json(cache / 'manifest.json', {'repository': REPO, 'commit': commit['sha'], 'tree': tree})
    manifest = read_json(cache / 'manifest.json')
    commit = manifest['commit']
    files = {entry['path']: entry for entry in manifest['tree']['tree'] if entry['type'] == 'blob'}
    paths = sorted(path for path in files if path.startswith(PREFIX) and path.endswith('.json'))

    def load(path):
        dest = cache / 'snapshots' / commit / Path(path)
        expected = files[path]['sha']
        if not dest.is_file():
            if not args.download:
                raise ValueError('Missing cached source: ' + path)
            raw = request('https://raw.githubusercontent.com/' + REPO + '/' + commit + '/' + quote(path, safe='/'))
            dest.parent.mkdir(parents=True, exist_ok=True)
            # Cache only verified complete blobs; a failed download cannot poison retries.
            if hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest() != expected:
                raise ValueError('Source hash mismatch: ' + path)
            dest.write_bytes(raw)
        raw = dest.read_bytes()
        if hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest() != expected:
            raise ValueError('Cached source hash mismatch: ' + path)
        rows = json.loads(raw.decode('utf-8-sig'))
        if not isinstance(rows, list) or any(not isinstance(row, dict) for row in rows):
            raise ValueError('Unsupported JSON structure: ' + path)
        return [stage_question(row, path, commit, files) for row in rows]

    with ThreadPoolExecutor(max_workers=6) as pool:
        questions = [question for result in pool.map(load, paths) for question in result]
    identities = Counter((question['source_path'], question['source_id']) for question in questions)
    fingerprints = defaultdict(list)
    for question in questions:
        if identities[(question['source_path'], question['source_id'])] > 1:
            question['review_issues'].append('duplicate_source_id')
        content = unicodedata.normalize('NFC', re.sub(r'^(?:Câu|Question)\s*\d+[.:)]?\s*', '', question['raw_question'])).lower()
        fingerprint = re.sub(r'\s+', ' ', content).strip()
        if fingerprint:
            fingerprints[(question['source_subject'], fingerprint)].append(question)
    for duplicates in fingerprints.values():
        if len(duplicates) > 1:
            for question in duplicates:
                question['review_issues'].append('duplicate_text')
    subjects = {}
    for subject in sorted(SUBJECTS):
        rows = [question for question in questions if question['source_subject'] == subject]
        subjects[subject] = {'subject': SUBJECTS[subject], 'questions': len(rows),
                             'splits': dict(Counter(question['split'] for question in rows)),
                             'issues': dict(Counter(issue for question in rows for issue in question['review_issues']))}
    report = {'repository': REPO, 'commit': commit, 'json_files': len(paths), 'total_questions': len(questions),
              'supported_subject_questions': sum(question['source_subject'] in SUPPORTED for question in questions),
              'ready_for_production': 0, 'ai_calls': 0, 'subjects': subjects,
              'reuse_terms': 'README invites research use with citation; no LICENSE file found in this snapshot.'}
    write_json(cache / 'staging.json', {'version': 'mindclock-vnhsge-staging-v1', 'items': questions})
    write_json(cache / 'audit.json', report)
    print(json.dumps(report, ensure_ascii=True, indent=2))


if __name__ == '__main__':
    main()
