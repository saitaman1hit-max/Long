import base64
import json
import os
import re
import subprocess
import unicodedata
from pathlib import Path
from tempfile import TemporaryDirectory

from image_quiz import ImageQuizError, prepare_image
from pdf_import import PdfImportError, read_answer_key_pages


POWERSHELL = Path(os.environ.get("SystemRoot", "C:/Windows")) / "System32/WindowsPowerShell/v1.0/powershell.exe"
OCR_SCRIPT = Path(__file__).with_name("read_answer_image.ps1")


def image_ocr_available():
    return os.name == "nt" and POWERSHELL.is_file()


def ocr_lines(words):
    rows = []
    for word in sorted(words, key=lambda item: item["y"]):
        if rows:
            anchor = rows[-1][0]
            if word["y"] - anchor["y"] <= max(3, 0.75 * min(word["height"], anchor["height"])):
                rows[-1].append(word)
                continue
        rows.append([word])
    return [" ".join(item["text"] for item in sorted(row, key=lambda item: item["x"])) for row in rows]


def normalize_key_line(line):
    folded = unicodedata.normalize("NFD", line.replace("Đ", "D").replace("đ", "d"))
    folded = "".join(character for character in folded if not unicodedata.combining(character))
    folded = re.sub(r"\bma\s*(?:de|so)\b", "MÃ ĐỀ", folded, flags=re.I)
    folded = re.sub(r"^ma(?=\s*:?\s*\d{2,8}$)", "MÃ ĐỀ", folded, flags=re.I)
    folded = re.sub(r"\bcau\b", "Câu", folded, flags=re.I)
    folded = re.sub(r"\bdap\s*an\b", "Đáp án", folded, flags=re.I)
    folded = re.sub(r"\bdung\b", "Đúng", folded, flags=re.I)
    section = re.match(r"^(?:phan|part)\s+([il1]{1,3}|[23])\b", folded, re.I)
    if section:
        number = section[1].upper().replace("L", "I")
        if len(number) > 1:
            number = number.replace("1", "I")
        folded = f"PHẦN {number}{folded[section.end():]}"
    if re.fullmatch(r"(?:\d{1,4}\s*[.)-]?\s*[A-D][\s,;]*)+", folded, re.I):
        return f"Đáp án: {folded}"
    return folded


def import_image_answer_key(raw, code, default_kind):
    if not image_ocr_available():
        raise ImageQuizError(503, "Máy chủ chưa hỗ trợ đọc ảnh đáp án. Bạn vẫn có thể tải PDF đáp án có chữ chọn được.")
    prepared = prepare_image(raw, max_dimension=2400)
    script = base64.b64encode(OCR_SCRIPT.read_text(encoding="utf-8").encode("utf-16-le")).decode("ascii")
    try:
        with TemporaryDirectory(prefix="onde-answer-") as directory:
            image_path = Path(directory) / "answer.png"
            prepared.save(image_path)
            process = subprocess.run(
                [str(POWERSHELL), "-NoProfile", "-NonInteractive", "-EncodedCommand", script],
                env={**os.environ, "ONDE_OCR_IMAGE": str(image_path)},
                capture_output=True, encoding="utf-8", check=True, timeout=25,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
        lines = [normalize_key_line(line) for line in ocr_lines(json.loads(process.stdout))]
    except subprocess.TimeoutExpired as error:
        raise ImageQuizError(503, "Mất quá nhiều thời gian để đọc ảnh. Hãy thử cắt sát bảng đáp án.") from error
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        raise ImageQuizError(503, "Không đọc được ảnh bằng OCR của Windows. Hãy kiểm tra gói ngôn ngữ OCR hoặc thử dùng PDF.") from error

    if any(line.count("MÃ ĐỀ") > 1 for line in lines):
        raise PdfImportError("Ảnh có nhiều mã đề trên cùng một hàng. Hãy cắt ảnh chỉ giữ bảng đáp án của mã đang soạn.")
    answers = read_answer_key_pages([(1, "\n".join(lines), False)], standalone=True, expected_code=code,
                                    default_kind=default_kind, source="Ảnh")
    if not answers:
        raise PdfImportError("Chưa đọc được đáp án. Hãy dùng ảnh rõ, chụp thẳng và hiện đủ số câu, đáp án, phần và mã đề nếu có.")
    return answers
