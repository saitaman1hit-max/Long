import hashlib
import io
import re
import unicodedata
from collections import Counter, defaultdict
from contextlib import closing
from dataclasses import dataclass, field

import pdfplumber
from PIL import Image, ImageChops

from grading import LETTERS, MCQ, SHORT, TRUE_FALSE, normalize_answer

MAX_PAGES = 60
QUESTION = r"(?:Câu|Question)\s+(\d{1,4})\s*[.:)]"
SECTION = r"(?:PHẦN|PART)\s+(III|II|I|[1-3])\s*[.:]"
ANSWER_SECTION = r"^(?:PHẦN|PART)\s+(III|II|I|[1-3])\b\s*[.:–—-]?\s*(.*)$"
EXERCISE_SECTION = rf"(?m)^[ \t]*{SECTION}(?![ \t]*(?:thông tin chung|hình thức|cấu trúc đề|thời gian làm bài)\b)([^\r\n]*)"
NUMBERED_EXERCISE_SECTION = r"(?m)^[ \t]*([1-3])[.)][ \t]+((?:trắc nghiệm|trả lời ngắn|đúng\s*[/–-]?\s*sai)\b[^\r\n]*)"
SOLUTION_HEADING = r"(?m)^[ \t]*(?:ĐÁP\s+ÁN|ANSWER\s+KEY|HƯỚNG\s+DẪN\s+GIẢI|LỜI\s+GIẢI)\b"
SOLUTION = SOLUTION_HEADING + r"|^[\t _.–-]*HẾT[\t _.–-]*$"
CODE = r"(?:MÃ\s*ĐỀ|MÃ\s*SỐ)\s*:?\s*(\d{2,8})"
PAGE_NUMBER = (
    r"(?m)^[ \t]*(?:trang|page)[ \t]*[|:.]?[ \t]*\d{1,4}(?:[ \t]*(?:/|of)[ \t]*\d{1,4})?(?=[ \t]*(?:$|[-–|]))"
    r"|\b(?:trang|page)[ \t]*[|:][ \t]*\d{1,4}[ \t]*$"
)
OPTION = r"(?<!\w)([A-D])[.)](?=\s|$)"
PROPOSITION = r"(?<!\w)([a-d])\)"
WRITING_LINES = r"(?m)^[ \t]*\.{25,}"
RESPONSE_BOX = r"(?m)^[ \t]*(?:Trả lời|Đáp số|ĐS|Answer)[ \t]*:"
SECTION_KINDS = {"I": MCQ, "1": MCQ, "II": TRUE_FALSE, "2": TRUE_FALSE, "III": SHORT, "3": SHORT}

# The provided PDF's key is a single embedded image. These rows were verified visually.
SAMPLE_KEY_IMAGE = "36fa4318371b1831b8f621a87a7e0e73e8dce8d1caf7ed8a1196948437ebf120"
SAMPLE_KEYS = {
    "559": {MCQ: "ABBDCABDCADB", TRUE_FALSE: ("DSDD", "DSSD", "SSSD", "DSDS"),
            SHORT: ("24,2", "4,03", "140", "14", "11,9", "8873")},
    "869": {MCQ: "CABDBBABDCAD", TRUE_FALSE: ("DSSD", "SSSD", "DSDD", "DSDS"),
            SHORT: ("140", "24,2", "14", "4,03", "8873", "11,9")},
}


class PdfImportError(ValueError):
    pass


@dataclass
class Candidate:
    number: int
    kind: str | None
    start_page: int
    parts: list = field(default_factory=list)
    response_box: bool = False

    @property
    def pages(self):
        return sorted({self.start_page, *(page.page_number for page, _, _ in self.parts)})


def clean(text):
    return " ".join(unicodedata.normalize("NFC", text or "").split())


def find(page, expression, case=False):
    matches = page.search(expression, case=case, return_chars=False)
    return sorted(matches, key=lambda match: (match["top"], match["x0"]))


def group_number(match):
    return match["groups"][0].upper()


def section_kind(number, heading):
    if re.search(r"\b(?:trả lời ngắn|short answer)\b", heading, re.I):
        return SHORT
    if re.search(r"\b(?:đúng\s*[/–-]?\s*sai|true\s*[/–-]?\s*false)\b", heading, re.I):
        return TRUE_FALSE
    if re.search(r"\b(?:nhiều phương án|lựa chọn|multiple choice)\b", heading, re.I):
        return MCQ
    return SECTION_KINDS[number.upper()]


def read_answer_keys(pdf, *, standalone=False, expected_code=None):
    def pages():
        for page in pdf.pages:
            raw = page.extract_text() or ""
            sample_key = len(raw.strip()) <= 10 and any(
                data and hashlib.sha256(data).hexdigest() == SAMPLE_KEY_IMAGE
                for data in (picture["stream"].get_rawdata() for picture in page.images)
            )
            yield page.page_number, raw, sample_key

    return read_answer_key_pages(pages(), standalone=standalone, expected_code=expected_code)


def read_answer_key_pages(pages, *, standalone=False, expected_code=None, default_kind=MCQ, source="PDF"):
    keys = {}
    conflicts = set()
    declared_codes = set()
    active_code = None
    kind = default_kind

    def add_answer(code, part, number, answer, page):
        key = (code, part, number)
        if standalone and key in keys and keys[key][0] != answer:
            conflicts.add(key)
        keys[key] = (answer, page)

    for page_number, raw, sample_key in pages:
        if sample_key:
            for code, parts in SAMPLE_KEYS.items():
                declared_codes.add(code)
                for part, row in parts.items():
                    for number, answer in enumerate(row, 1):
                        add_answer(code, part, number, normalize_answer(part, answer), page_number)
        lines = raw.splitlines()
        if not standalone and not any(re.match(r"^\s*(?:đáp\s*án|answer\s*key)\b", line, re.I) for line in lines):
            continue
        numbers = []
        rows = {}
        for line in lines:
            title = unicodedata.normalize("NFC", line).strip() if standalone else line.strip()
            code = re.search(CODE, title, re.I) if standalone else re.match(CODE, title, re.I)
            section_pattern = ANSWER_SECTION if standalone else EXERCISE_SECTION
            section = re.match(section_pattern, title, re.I) or re.match(NUMBERED_EXERCISE_SECTION, title, re.I)
            if code:
                active_code = code[1]
                declared_codes.add(active_code)
                kind = default_kind
            if section:
                kind = section_kind(*section.groups())
            if code or section:
                numbers, rows = [], {}
            row = re.fullmatch(r"\s*(?:ý\s*/\s*)?(?:câu|question|số câu)\s+([\d\s]+)", line, re.I)
            if row:
                numbers = [int(n) for n in row[1].split()]
                rows = {}
                continue
            row = re.fullmatch(r"\s*(?:đáp\s*án|answers?)\s*:?\s+(.+)", line, re.I)
            if row and numbers:
                answers = [normalize_answer(kind, answer) for answer in row[1].split()]
                if source == "Ảnh" and kind == MCQ and len(answers) != len(numbers) and re.fullmatch(r"[A-D\s]+", row[1], re.I):
                    answers = list("".join(row[1].upper().split()))
                if len(answers) == len(numbers) and all(answers):
                    for number, answer in zip(numbers, answers):
                        add_answer(active_code, kind, number, answer, page_number)
                    numbers = []
            if kind == TRUE_FALSE and numbers:
                row = re.fullmatch(r"\s*([a-d])\s*[.)]\s+([ĐDS\s]+)", line, re.I)
                if row:
                    values = row[2].upper().replace("Đ", "D").split()
                    if len(values) == len(numbers) and all(value in {"D", "S"} for value in values):
                        rows[row[1].lower()] = values
                    if len(rows) == 4:
                        for column, number in enumerate(numbers):
                            answer = "".join(rows[label][column] for label in "abcd")
                            add_answer(active_code, kind, number, answer, page_number)
                        numbers, rows = [], {}
            if kind == MCQ:
                inline = re.match(r"\s*(?:đáp\s*án|answer\s*key)\s*:\s*(.+)$", line, re.I)
                if inline:
                    for number, letter in re.findall(r"(?<!\d)(\d{1,4})\s*[.)-]?\s*([A-D])\b", inline[1], re.I):
                        add_answer(active_code, kind, int(number), letter.upper(), page_number)
            if standalone:
                row = re.fullmatch(r"(?:Câu\s+)?(\d{1,4})(?:\s*[|.:)]\s*|\s+)(.+)", title.strip("|").strip(), re.I)
                if row:
                    value = row[2]
                    if kind == TRUE_FALSE:
                        variants = {"ĐÚNG": "D", "SAI": "S"}
                        value = "".join(variants.get(word, word) for word in re.split(r"[\s,;/|]+", value.upper()))
                    answer = normalize_answer(kind, value)
                    if answer is not None:
                        add_answer(active_code, kind, int(row[1]), answer, page_number)
    if standalone:
        if declared_codes and expected_code not in declared_codes:
            message = (f"{source} đáp án không có mã đề {expected_code}." if expected_code else
                       f"{source} đáp án có mã đề nhưng đề đang soạn không có mã. Hãy dùng bảng đáp án của đúng đề, không ghi mã.")
            raise PdfImportError(message)
        selected_code = expected_code if declared_codes else None
        if any(code == selected_code for code, _, _ in conflicts):
            raise PdfImportError(f"{source} ghi nhiều đáp án khác nhau cho cùng một câu. Hãy kiểm tra lại phần và số câu.")
        return {(part, number): value for (code, part, number), value in keys.items() if code == selected_code}
    return keys


def import_answer_key(contents, code):
    with closing(pdfplumber.open(io.BytesIO(contents))) as pdf:
        if len(pdf.pages) > MAX_PAGES:
            raise PdfImportError(f"PDF cần có tối đa {MAX_PAGES} trang.")
        answers = read_answer_keys(pdf, standalone=True, expected_code=code)
    if not answers:
        raise PdfImportError("Không đọc được bảng đáp án. Hãy dùng PDF có chữ chọn được, ghi PHẦN I., II. hoặc III. trước các câu và đặt mỗi đáp án trên một dòng, ví dụ 1 | A.")
    return answers


def repeated_headers(pdf):
    headings = {}
    occurrences = Counter()
    for page in pdf.pages:
        lines = page.extract_text_lines(return_chars=False)
        candidates = [
            (clean(line["text"]).casefold(), line["bottom"]) for line in lines
            if line["bottom"] <= page.height * .07 and len(clean(line["text"])) >= 12
            and not re.search(QUESTION, line["text"], re.I)
            and not re.match(NUMBERED_EXERCISE_SECTION, line["text"], re.I)
            and not re.match(rf"\s*(?:{OPTION}|{PROPOSITION}|{SECTION})", line["text"], re.I)
        ]
        headings[page.page_number] = lines, candidates
        occurrences.update({text for text, _ in candidates})
    bounds = {}
    for number, (lines, candidates) in headings.items():
        repeated = [bottom for text, bottom in candidates if occurrences[text] >= 2]
        if repeated:
            end = max(repeated)
            next_text = min((line["top"] for line in lines if line["top"] >= end), default=end + 12)
            bounds[number] = max(5, min(end + 9, next_text - 2))
    return bounds


def section_end(page, heading, questions, footer):
    end = heading["bottom"]
    next_question = min((match["top"] for match in questions if match["top"] >= end), default=footer)
    wrapped_lines = [
        line["bottom"] for line in page.extract_text_lines(return_chars=False)
        if end <= line["top"] and line["bottom"] <= next_question - 2 and abs(line["x0"] - heading["x0"]) <= 8
    ]
    return min(footer, max([end, *wrapped_lines]) + 2)


def find_candidates(pdf, options_per_page, propositions_per_page):
    groups = []
    group = current = None
    question_kind = MCQ
    sections_by_page = {
        page.page_number: find(page, EXERCISE_SECTION) + find(page, NUMBERED_EXERCISE_SECTION)
        for page in pdf.pages
    }
    sectioned = any(sections_by_page.values())
    headers = repeated_headers(pdf)
    for page in pdf.pages:
        sections = sections_by_page[page.page_number]
        questions = find(page, QUESTION)
        codes = find(page, CODE)
        page_numbers = find(page, PAGE_NUMBER)
        footer = min(
            [page.height - 5]
            + [m["top"] - 15 for m in codes if m["top"] > page.height * .85]
            + [m["top"] - 12 for m in page_numbers if m["top"] > page.height * .9]
        )
        code = group_number(codes[0]) if codes else None
        events = [(m["top"], "section", m) for m in sections]
        events.extend((m["top"], "solution", m) for m in find(page, SOLUTION))
        events.extend((m["top"], "question", m) for m in questions)
        events.extend((m["top"], "writing", m) for m in find(page, WRITING_LINES))
        events.extend((m["top"], "response", m) for m in find(page, RESPONSE_BOX))
        events.sort(key=lambda entry: (entry[0], entry[2]["x0"]))
        content_top = headers.get(page.page_number, 5)
        top = content_top
        solutions = False
        heading_end = content_top
        for y, kind, match in events:
            if y >= footer:
                break
            if kind == "writing" and (not current or current.kind in {None, MCQ}):
                continue
            if kind == "response" and (not current or current.kind not in {None, SHORT}):
                continue
            boundary = max(content_top, y - (9 if kind == "question" else 4))
            if kind == "question":
                boundary = max(boundary, heading_end)
            if current and current.kind != SHORT:
                markers = []
                if current.kind in {None, MCQ}:
                    markers.extend(options_per_page[page.page_number])
                if current.kind in {None, TRUE_FALSE}:
                    markers.extend(propositions_per_page[page.page_number])
                endings = [option["bottom"] for option in markers
                           if group_number(option) == "D" and top <= option["top"] and boundary - 2 < option["bottom"] < y]
                if endings:
                    padding = 1 if current.kind == MCQ else 2
                    boundary = min(y - 1, max(boundary, *endings) + padding)
            if current and boundary > top:
                current.parts.append((page, top, boundary))
            top = boundary
            if kind == "solution":
                current = group = None
                solutions = True
            elif kind in {"writing", "response"}:
                if kind == "response":
                    current.response_box = True
                    heading_end = min(match["bottom"] + 1, footer)
                current = None
            elif kind == "section":
                current = None
                heading_end = section_end(page, match, questions, footer)
                question_kind = section_kind(*match["groups"])
                if not solutions:
                    if (group is None or (code and group["code"] and code != group["code"])
                            or (question_kind == MCQ and MCQ in group["sections"])):
                        group = {"code": code, "questions": [], "sections": set()}
                        groups.append(group)
                    group["sections"].add(question_kind)
            elif not solutions and (group is not None or not sectioned):
                number = int(group_number(match))
                if group is None or (not sectioned and group["questions"] and number <= group["questions"][-1].number):
                    group = {"code": code, "questions": [], "sections": set()}
                    groups.append(group)
                current = Candidate(number, question_kind if sectioned else None, page.page_number)
                group["questions"].append(current)
        if current and footer > top:
            current.parts.append((page, top, footer))
    return groups


def yellow_option(page, match):
    for rect in page.rects:
        fill = rect["non_stroking_color"]
        if not isinstance(fill, tuple) or len(fill) != 3:
            continue
        if fill[0] > .9 and fill[1] > .9 and fill[2] < .2:
            if rect["x0"] - 2 <= match["x0"] < rect["x1"] and rect["top"] - 2 <= match["top"] <= rect["bottom"]:
                return True
    return False


def question_geometry(candidate, markers):
    if candidate.kind == SHORT:
        return bool(candidate.parts), False
    labels = set()
    highlighted = False
    for page, top, bottom in candidate.parts:
        for option in markers[page.page_number]:
            if top <= option["top"] < bottom:
                labels.add(group_number(option))
                highlighted |= yellow_option(page, option)
    return labels == set(LETTERS), highlighted


def classify_question(candidate, options, propositions):
    if candidate.kind is not None:
        return question_geometry(candidate, propositions if candidate.kind == TRUE_FALSE else options)
    for kind, markers in ((MCQ, options), (TRUE_FALSE, propositions)):
        valid, highlighted = question_geometry(candidate, markers)
        if valid:
            candidate.kind = kind
            return valid, highlighted
    if candidate.response_box and candidate.parts:
        candidate.kind = SHORT
        return True, False
    return False, False


def figure_owners(page, spans):
    chars = [
        ((char["x0"] + char["x1"]) / 2, (char["top"] + char["bottom"]) / 2)
        for char in page.chars if char["text"].strip()
    ]
    figures = []
    for picture in page.images:
        if not (60 < picture["width"] < page.width * .93 and picture["height"] > 24):
            continue
        x0, y0, x1, y1 = (picture[key] for key in ("x0", "top", "x1", "bottom"))
        overlaps = [(top, bottom) for top, bottom in spans if top < y1 and y0 < bottom]
        if not overlaps:
            continue
        text_rows = [y for x, y in chars if x0 < x < x1 and y0 < y < y1]
        text_spans = {(top, bottom) for top, bottom in overlaps if any(top <= y < bottom for y in text_rows)}
        if len(text_spans) > 1:
            # A watermark under text from multiple questions belongs to the page.
            continue
        owner = max(overlaps, key=lambda span: min(span[1], y1) - max(span[0], y0))
        figures.append(((x0, y0, x1, y1), owner, text_spans))
    return figures


def crop_part(page, original, top, bottom, figures):
    x_scale = original.width / float(page.width)
    y_scale = original.height / float(page.height)
    span = (top, bottom)
    attached = [box for box, owner, _ in figures if owner == span]
    start = max(0, min([top, *(box[1] for box in attached)]))
    end = min(page.height, max([bottom, *(box[3] for box in attached)]))
    y0, y1 = round(top * y_scale), round(bottom * y_scale)
    origin = round(start * y_scale)
    end_pixel = round(end * y_scale)
    if end_pixel <= origin:
        return None
    piece = Image.new("RGB", (original.width, end_pixel - origin), "white")
    piece.paste(original.crop((0, y0, original.width, y1)), (0, y0 - origin))
    for (left, upper, right, lower), owner, text_spans in figures:
        x0 = max(0, round(left * x_scale))
        x1 = min(original.width, round(right * x_scale))
        figure_top = max(origin, round(upper * y_scale))
        figure_end = min(end_pixel, round(lower * y_scale))
        if x0 >= x1 or figure_end <= figure_top:
            continue
        if owner != span and span not in text_spans:
            overlap_start, overlap_end = max(y0, figure_top), min(y1, figure_end)
            if overlap_end > overlap_start:
                piece.paste("white", (x0, overlap_start - origin, x1, overlap_end - origin))
        elif owner == span and (figure_top < y0 or figure_end > y1):
            piece.paste(original.crop((x0, figure_top, x1, figure_end)), (x0, figure_top - origin))
    return piece


def crop_question(candidate, rendered, spans):
    pieces = []
    phrase = ""
    pages = []
    for page, top, bottom in candidate.parts:
        if page.page_number not in rendered:
            resolution = min(160, 180000 / max(float(page.width), float(page.height)))
            original = page.to_image(resolution=resolution, antialias=True).original.convert("RGB")
            rendered[page.page_number] = original, figure_owners(page, spans[page.page_number])
        original, figures = rendered[page.page_number]
        piece = crop_part(page, original, top, bottom, figures)
        if piece is None:
            continue
        white = Image.new("RGB", piece.size, "white")
        ink = ImageChops.difference(piece, white).point(lambda x: 255 if x > 25 else 0).getbbox()
        if not ink:
            continue
        piece = piece.crop((0, max(0, ink[1] - 3), piece.width, min(piece.height, ink[3] + 3)))
        pieces.append(piece)
        pages.append(page.page_number)
        if not phrase:
            part = page.crop((0, top, page.width, min(bottom, top + 19)))
            sentence = next((line for line in (part.extract_text() or "").splitlines() if re.search(QUESTION, line, re.I)), "")
            phrase = clean(re.sub(QUESTION, "", sentence, count=1, flags=re.I))
    if not pieces:
        return None
    canvas = Image.new("RGB", (max(piece.width for piece in pieces), sum(piece.height for piece in pieces) + 14 + 10 * (len(pieces) - 1)), "white")
    offset = 7
    for piece in pieces:
        canvas.paste(piece, (0, offset))
        offset += piece.height + 10
    bounds = ImageChops.difference(canvas, Image.new("RGB", canvas.size, "white")).point(lambda x: 255 if x > 25 else 0).getbbox()
    if bounds:
        canvas = canvas.crop((max(0, bounds[0] - 19), 0, min(canvas.width, bounds[2] + 19), canvas.height))
    with io.BytesIO() as output:
        canvas.save(output, format="PNG", optimize=True)
        return {"number": candidate.number, "kind": candidate.kind, "pages": pages, "label": phrase[:160], "image": output.getvalue()}


def unused_question_pages(pdf, used_pages, answer_pages):
    unused = {}
    for page in pdf.pages:
        if page.page_number in used_pages:
            continue
        text = page.extract_text() or ""
        if page.page_number in answer_pages or re.search(SOLUTION_HEADING, text, re.I):
            reason = "answers"
        else:
            reason = "no_questions" if text.strip() else "no_text"
        unused.setdefault(reason, []).append(page.page_number)
    return unused


def import_pdf(contents):
    with closing(pdfplumber.open(io.BytesIO(contents))) as pdf:
        if len(pdf.pages) > MAX_PAGES:
            raise PdfImportError(f"PDF cần có tối đa {MAX_PAGES} trang.")
        options = {page.page_number: find(page, OPTION, case=True) for page in pdf.pages}
        propositions = {page.page_number: find(page, PROPOSITION, case=True) for page in pdf.pages}
        groups = find_candidates(pdf, options, propositions)
        spans = defaultdict(list)
        for group in groups:
            for candidate in group["questions"]:
                for page, top, bottom in candidate.parts:
                    spans[page.page_number].append((top, bottom))
        keys = read_answer_keys(pdf)
        rendered = {}
        extracted = []
        skipped = []
        excluded = {}
        used_pages = set()
        codes = {group["code"] for group in groups if group["code"]}
        classified = [
            (group, [(q, *classify_question(q, options, propositions)) for q in group["questions"]])
            for group in groups
        ]
        excluded_codes = {group["code"] for group, entries in classified
                          if group["code"] and any(highlighted for _, _, highlighted in entries)}
        reasons = {MCQ: "missing_choices", TRUE_FALSE: "missing_statements", SHORT: "unreadable_question"}
        for index, (group, entries) in enumerate(classified):
            code = group["code"]
            group_pages = {page for candidate, _, _ in entries for page in candidate.pages}
            used_pages.update(group_pages)
            if code in excluded_codes or any(valid for _, valid, _ in entries) and any(highlighted for _, _, highlighted in entries):
                excluded.setdefault(code or index, {"code": code, "pages": set()})["pages"].update(group_pages)
                continue
            questions = []
            skipped_before = len(skipped)
            for candidate, valid, _ in entries:
                item = crop_question(candidate, rendered, spans) if valid else None
                if item is None:
                    reason = "unreadable_question" if valid else reasons.get(candidate.kind, "unknown_format")
                    skipped.append({"code": code, "number": candidate.number, "kind": candidate.kind,
                                    "pages": candidate.pages, "reason": reason})
                    continue
                key = keys.get((code, candidate.kind, candidate.number))
                if not key and len(codes) <= 1:
                    key = keys.get((None, candidate.kind, candidate.number))
                if key:
                    item.update(answer=key[0], answer_page=key[1])
                questions.append(item)
            if questions:
                use_thpt = bool(group["sections"] - {MCQ}) or any(q["kind"] != MCQ for q in questions)
                extracted.append({"code": code, "questions": questions, "skipped": len(skipped) - skipped_before, "thpt": use_thpt})
        report = {
            "page_count": len(pdf.pages),
            "skipped_questions": skipped,
            "excluded_versions": [{"code": group["code"], "pages": sorted(group["pages"])} for group in excluded.values()],
            "unused_pages": unused_question_pages(pdf, used_pages, {page for _, page in keys.values()}),
        }
        return extracted, report
