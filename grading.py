import re
from collections import Counter
from decimal import Decimal


MCQ = "mcq"
TRUE_FALSE = "true_false"
SHORT = "short"
LETTERS = "ABCD"
TF_POINTS = (0, 10, 25, 50, 100)
PART_POINTS = {MCQ: 25, TRUE_FALSE: 100, SHORT: 50}
TF_TRANSLATION = str.maketrans({"Đ": "D", "−": "-"})


def normalize_answer(kind, value, *, partial=False):
    if not isinstance(value, str):
        return None
    value = value.strip().upper().translate(TF_TRANSLATION)
    if kind == MCQ:
        return value if len(value) == 1 and value in LETTERS else None
    if kind == TRUE_FALSE:
        allowed = "DS_" if partial else "DS"
        return value if len(value) == 4 and value != "____" and all(letter in allowed for letter in value) else None
    if kind == SHORT and re.fullmatch(r"[+-]?(?:\d{1,12}(?:[,.]\d{1,12})?|[,.]\d{1,12})", value, re.ASCII):
        number = Decimal(value.replace(",", "."))
        return format(number.normalize() if number else Decimal(0), "f")
    return None


def valid_part_points(questions, points):
    kinds = {question["kind"] for question in questions}
    return (isinstance(points, dict) and points.keys() == PART_POINTS.keys()
            and all(type(value) is int and (1 <= value <= 1000 if kind in kinds else value == 0)
                    for kind, value in points.items())
            and sum(points.values()) == 1000)


def score_answers(questions, responses, use_thpt, part_points=None):
    correct = 0
    breakdown = {}
    review = {}
    section_scoring = use_thpt or part_points is not None
    if section_scoring:
        counts = Counter(question["kind"] for question in questions)
        maximum = sum(PART_POINTS[kind] * count for kind, count in counts.items())
        totals = {kind: part_points[kind] if part_points is not None else 1000 * PART_POINTS[kind] * count / maximum
                  for kind, count in counts.items()}
    for question in questions:
        identifier = str(question["id"])
        kind = question["kind"]
        answer = question["answer"]
        given = responses.get(identifier)
        units = 4 if kind == TRUE_FALSE else 1
        matched = sum(left == right for left, right in zip(given or "____", answer)) if kind == TRUE_FALSE else int(given == answer)
        correct += matched == units
        mark = review[identifier] = {"given": given, "answer": answer, "matched": matched, "units": units}
        if not section_scoring:
            continue
        possible = totals[kind] / counts[kind]
        points = possible * TF_POINTS[matched] / 100 if kind == TRUE_FALSE else possible * matched
        mark.update(score=points / 100, max_score=possible / 100)
        part = breakdown.setdefault(kind, {"total": 0, "matched": 0, "points": 0})
        part["matched"] += matched
        part["total"] += units
        part["points"] += points
    earned = sum(part["points"] for part in breakdown.values()) if section_scoring else 1000 * correct / len(questions)
    score = round(earned + 1e-9) / 100
    return {
        "correct": correct, "total": len(questions), "answered": len(responses), "score": score,
        "max_score": 10,
        "parts": {kind: {"correct": part["matched"], "total": part["total"], "score": part["points"] / 100,
                         "max_score": totals[kind] / 100} for kind, part in breakdown.items()},
        "review": review,
    }
