import argparse
import hashlib
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import time
import unicodedata
from collections import Counter
from contextlib import closing, contextmanager
from html import escape
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from random import sample
from urllib.parse import parse_qs, unquote, urlparse

from pdfminer.pdfdocument import PDFPasswordIncorrect
from pdfminer.pdfparser import PDFSyntaxError
from PIL import Image

from answer_image import image_ocr_available, import_image_answer_key
from grading import MCQ, SHORT, normalize_answer, score_answers, valid_part_points
from image_quiz import MAX_IMAGE_BODY, MAX_IMAGE_BYTES, ImageQuizError, ImageQuizGenerator, image_item
from pdf_import import PdfImportError, import_answer_key, import_pdf


ROOT = Path(__file__).resolve().parent
MAX_UPLOAD = 15 * 1024 * 1024
MAX_AVATAR = 48 * 1024
STATIC = {"/": "index.html", "/styles.css": "styles.css", "/app.js": "app.js", "/favicon.ico": "favicon.ico",
          "/theme.css": "theme.css",
          "/assets/onde-logo.png": "assets/onde-logo.png"}
USERNAME = r"[a-z0-9_]{3,24}"
SESSION_LIFETIME = 30 * 24 * 60 * 60
DEFAULT_EXAM_MINUTES = 45
QUIZ_REACTIONS = ("like", "love", "care", "haha", "wow", "sad", "angry")
QUIZ_CLASSIFICATION = {"subject": ("Môn học", 60), "grade_level": ("Lớp", 40), "topic": ("Chủ đề", 100)}
CLASSIFICATION_CHOICES = {
    "subject": ("Toán", "Vật lý", "Hóa học", "Sinh học", "Tiếng Anh", "Lịch sử", "Địa lí",
                "Công nghệ", "Kinh tế và pháp luật", "Tin học"),
    "grade_level": ("9", "10", "11", "12"),
}


def search_key(text):
    lowered = unicodedata.normalize("NFKD", text.casefold().replace("đ", "d"))
    return " ".join("".join(char for char in lowered if not unicodedata.combining(char)).split())


def password_digest(password, salt):
    try:
        encoded = password.encode("utf-8")
    except UnicodeEncodeError as error:
        raise ApiError(400, "Mật khẩu chứa ký tự không hợp lệ.") from error
    return hashlib.scrypt(encoded, salt=salt, n=2**14, r=8, p=1)


def session_digest(token):
    return hashlib.sha256(token.encode("utf-8")).digest()


class ApiError(ValueError):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def parse_pdf(data, importer, *args):
    if len(data) > MAX_UPLOAD or b"%PDF-" not in data[:1024]:
        raise ApiError(400, "Hãy chọn một tệp PDF có dung lượng tối đa 15 MB.")
    try:
        return importer(data, *args)
    except PdfImportError as error:
        raise ApiError(422, str(error)) from error
    except (ValueError, OSError, RuntimeError, PDFSyntaxError, PDFPasswordIncorrect) as error:
        raise ApiError(422, "Không mở được PDF này. Hãy kiểm tra tệp và bỏ mật khẩu nếu có.") from error


class QuizStore:
    def __init__(self, path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.execute("PRAGMA journal_mode = WAL")
            db.executescript("""
                CREATE TABLE IF NOT EXISTS profiles (token TEXT PRIMARY KEY);
                CREATE TABLE IF NOT EXISTS accounts (
                    owner TEXT PRIMARY KEY REFERENCES profiles(token), username TEXT NOT NULL UNIQUE,
                    display_name TEXT NOT NULL, search_name TEXT NOT NULL, salt BLOB NOT NULL, password_hash BLOB NOT NULL
                );
                CREATE TABLE IF NOT EXISTS avatars (
                    owner TEXT PRIMARY KEY REFERENCES accounts(owner), jpeg BLOB NOT NULL
                );
                CREATE TABLE IF NOT EXISTS community_moderators (
                    owner TEXT PRIMARY KEY REFERENCES accounts(owner)
                );
                CREATE TABLE IF NOT EXISTS account_sessions (
                    digest BLOB PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(owner), expires INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS quizzes (
                    id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES profiles(token),
                    title TEXT NOT NULL, code TEXT, filename TEXT NOT NULL,
                    published INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    thpt INTEGER NOT NULL DEFAULT 0, profile_published INTEGER NOT NULL DEFAULT 0,
                    subject TEXT NOT NULL DEFAULT '', grade_level TEXT NOT NULL DEFAULT '', topic TEXT NOT NULL DEFAULT '',
                    exam_minutes INTEGER NOT NULL DEFAULT 45, deleted INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS questions (
                    id INTEGER PRIMARY KEY, quiz TEXT NOT NULL REFERENCES quizzes(id), number INTEGER NOT NULL,
                    pages TEXT NOT NULL, label TEXT NOT NULL, image BLOB NOT NULL, answer TEXT, answer_page INTEGER,
                    kind TEXT NOT NULL DEFAULT 'mcq', source_number INTEGER, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE(quiz, number)
                );
                CREATE TABLE IF NOT EXISTS attempts (
                    id INTEGER PRIMARY KEY, player TEXT NOT NULL REFERENCES profiles(token),
                    quiz TEXT NOT NULL REFERENCES quizzes(id), correct INTEGER NOT NULL, total INTEGER NOT NULL,
                    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, score REAL, max_score REAL, review TEXT,
                    mode TEXT NOT NULL DEFAULT 'practice'
                );
                CREATE TABLE IF NOT EXISTS quiz_first_scores (
                    quiz TEXT NOT NULL REFERENCES quizzes(id), player TEXT NOT NULL REFERENCES accounts(owner),
                    attempt INTEGER NOT NULL REFERENCES attempts(id), show_name INTEGER NOT NULL,
                    PRIMARY KEY(quiz, player)
                );
                CREATE TABLE IF NOT EXISTS saved_quizzes (
                    player TEXT NOT NULL REFERENCES profiles(token), quiz TEXT NOT NULL REFERENCES quizzes(id),
                    saved_at INTEGER NOT NULL, PRIMARY KEY (player, quiz)
                );
                CREATE TABLE IF NOT EXISTS timed_runs (
                    player TEXT NOT NULL REFERENCES profiles(token), quiz TEXT NOT NULL REFERENCES quizzes(id),
                    id TEXT NOT NULL, deadline INTEGER NOT NULL, answers TEXT NOT NULL DEFAULT '{}', result TEXT,
                    PRIMARY KEY (player, quiz)
                );
                CREATE TABLE IF NOT EXISTS quick_runs (
                    player TEXT NOT NULL REFERENCES profiles(token), quiz TEXT NOT NULL REFERENCES quizzes(id),
                    id TEXT NOT NULL UNIQUE, question_ids TEXT NOT NULL, result TEXT,
                    PRIMARY KEY (player, quiz)
                );
                CREATE TABLE IF NOT EXISTS quiz_comments (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, quiz TEXT NOT NULL REFERENCES quizzes(id),
                    owner TEXT NOT NULL REFERENCES accounts(owner), body TEXT NOT NULL,
                    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE INDEX IF NOT EXISTS quiz_comments_by_quiz ON quiz_comments(quiz, id);
                CREATE TABLE IF NOT EXISTS quiz_comment_votes (
                    comment INTEGER NOT NULL REFERENCES quiz_comments(id) ON DELETE CASCADE,
                    owner TEXT NOT NULL REFERENCES accounts(owner), choice TEXT NOT NULL DEFAULT 'like',
                    PRIMARY KEY (comment, owner)
                );
                CREATE TABLE IF NOT EXISTS quiz_votes (
                    quiz TEXT NOT NULL REFERENCES quizzes(id), owner TEXT NOT NULL REFERENCES accounts(owner),
                    choice TEXT NOT NULL, PRIMARY KEY(quiz, owner)
                );
            """)
        with self.connect(write=True) as db:
            tables = {row["name"] for row in db.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
            if "follows" not in tables:
                db.execute("""
                    CREATE TABLE follows (
                        follower TEXT NOT NULL REFERENCES accounts(owner), followed TEXT NOT NULL REFERENCES accounts(owner),
                        PRIMARY KEY (follower, followed), CHECK (follower <> followed)
                    )
                """)
                if "friendships" in tables:
                    db.execute("""
                        INSERT INTO follows(follower, followed)
                        SELECT person_a, person_b FROM friendships WHERE accepted = 1 OR requester = person_a
                        UNION ALL
                        SELECT person_b, person_a FROM friendships WHERE accepted = 1 OR requester = person_b
                    """)
            db.execute("CREATE INDEX IF NOT EXISTS follows_by_recipient ON follows(followed, follower)")
            additions = {
                "quizzes": {
                    "thpt": "INTEGER NOT NULL DEFAULT 0", "profile_published": "INTEGER NOT NULL DEFAULT 0",
                    **dict.fromkeys(QUIZ_CLASSIFICATION, "TEXT NOT NULL DEFAULT ''"),
                    "exam_minutes": f"INTEGER NOT NULL DEFAULT {DEFAULT_EXAM_MINUTES}",
                    "deleted": "INTEGER NOT NULL DEFAULT 0", "part_points": "TEXT",
                },
                "questions": {
                    "kind": "TEXT NOT NULL DEFAULT 'mcq'", "source_number": "INTEGER",
                    "content": "TEXT", "suggested_answer": "TEXT", "deleted": "INTEGER NOT NULL DEFAULT 0",
                    "explanation": "TEXT NOT NULL DEFAULT ''", "explanation_answer": "TEXT",
                },
                "attempts": {"score": "REAL", "max_score": "REAL", "review": "TEXT", "mode": "TEXT NOT NULL DEFAULT 'practice'"},
                "timed_runs": {"answer_key": "TEXT", "part_points": "TEXT"},
                "quick_runs": {"answer_key": "TEXT"},
                "quiz_comments": {"parent": "INTEGER REFERENCES quiz_comments(id) ON DELETE CASCADE"},
                "quiz_comment_votes": {"choice": "TEXT NOT NULL DEFAULT 'like'"},
            }
            for table, columns in additions.items():
                existing = {row["name"] for row in db.execute(f"PRAGMA table_info({table})")}
                for name, definition in columns.items():
                    if name not in existing:
                        db.execute(f"ALTER TABLE {table} ADD COLUMN {name} {definition}")
            db.execute("CREATE INDEX IF NOT EXISTS quiz_comments_by_thread ON quiz_comments(quiz, parent, id)")

    @contextmanager
    def connect(self, write=False):
        with closing(sqlite3.connect(self.path, timeout=10)) as db:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys = ON")
            with db:
                if write:
                    db.execute("BEGIN IMMEDIATE")
                yield db

    def profile(self, token):
        with self.connect() as db:
            if token and db.execute("""
                SELECT 1 FROM profiles p WHERE p.token = ? AND NOT EXISTS(SELECT 1 FROM accounts a WHERE a.owner = p.token)
            """, (token,)).fetchone():
                return token, False
        token = secrets.token_urlsafe(32)
        with self.connect(write=True) as db:
            db.execute("INSERT INTO profiles VALUES (?)", (token,))
        return token, True

    @staticmethod
    def new_session(db, owner):
        token = secrets.token_urlsafe(32)
        now = int(time.time())
        db.execute("DELETE FROM account_sessions WHERE expires <= ?", (now,))
        db.execute("INSERT INTO account_sessions VALUES (?, ?, ?)", (session_digest(token), owner, now + SESSION_LIFETIME))
        return token

    def session_owner(self, token):
        if not token or len(token) != 43:
            return None
        with self.connect() as db:
            row = db.execute("SELECT owner FROM account_sessions WHERE digest = ? AND expires > ?",
                             (session_digest(token), int(time.time()))).fetchone()
            return row["owner"] if row else None

    @staticmethod
    def account_details(db, owner):
        account = db.execute("SELECT username, display_name FROM accounts WHERE owner = ?", (owner,)).fetchone()
        return dict(account) if account else None

    @staticmethod
    def can_unpublish_community(db, owner):
        return db.execute("SELECT 1 FROM community_moderators WHERE owner = ?", (owner,)).fetchone() is not None

    def avatar(self, username):
        with self.connect() as db:
            row = db.execute("SELECT v.jpeg FROM avatars v JOIN accounts a USING (owner) WHERE a.username = ?", (username,)).fetchone()
        if not row:
            raise ApiError(404, "Chưa có ảnh đại diện.")
        return row["jpeg"]

    def save_avatar(self, owner, username, jpeg):
        with self.connect(write=True) as db:
            account = self.account_details(db, owner)
            if not account or account["username"] != username:
                raise ApiError(403, "Bạn chỉ có thể đổi ảnh của mình.")
            try:
                with Image.open(BytesIO(jpeg), formats=["JPEG"]) as image:
                    if image.size != (160, 160):
                        raise ApiError(400, "Ảnh đại diện phải được xử lý về 160 × 160 pixel.")
                    image.load()
            except (OSError, Image.DecompressionBombError) as error:
                raise ApiError(400, "Không mở được ảnh đại diện.") from error
            db.execute("INSERT INTO avatars VALUES (?, ?) ON CONFLICT(owner) DO UPDATE SET jpeg = excluded.jpeg", (owner, jpeg))

    def register(self, owner, payload):
        username, password = payload.get("username"), payload.get("password")
        display = payload.get("display_name", "")
        username = username.strip().lower() if isinstance(username, str) else ""
        if not re.fullmatch(USERNAME, username):
            raise ApiError(400, "Tên tài khoản cần 3–24 ký tự, chỉ gồm chữ không dấu, số hoặc dấu gạch dưới.")
        if not isinstance(password, str) or not 8 <= len(password) <= 128:
            raise ApiError(400, "Mật khẩu cần từ 8 đến 128 ký tự.")
        if not isinstance(display, str) or len(display.strip()) > 60 or any(not char.isprintable() for char in display):
            raise ApiError(400, "Tên hiển thị cần tối đa 60 ký tự.")
        display = display.strip() or username
        salt = secrets.token_bytes(16)
        digest = password_digest(password, salt)
        with self.connect(write=True) as db:
            if self.account_details(db, owner):
                raise ApiError(409, "Trình duyệt này vừa tạo tài khoản. Hãy đăng nhập để tiếp tục.")
            if db.execute("SELECT 1 FROM accounts WHERE username = ?", (username,)).fetchone():
                raise ApiError(409, "Tên tài khoản này đã được dùng.")
            db.execute("INSERT INTO accounts VALUES (?, ?, ?, ?, ?, ?)", (owner, username, display, search_key(display), salt, digest))
            return self.new_session(db, owner)

    def login(self, payload):
        username, password = payload.get("username"), payload.get("password")
        username = username.strip().lower() if isinstance(username, str) else ""
        if not re.fullmatch(USERNAME, username) or not isinstance(password, str) or not 8 <= len(password) <= 128:
            raise ApiError(401, "Tên tài khoản hoặc mật khẩu chưa đúng.")
        with self.connect() as db:
            account = db.execute("SELECT owner, salt, password_hash FROM accounts WHERE username = ?", (username,)).fetchone()
        digest = password_digest(password, account["salt"] if account else bytes(16))
        if not account or not secrets.compare_digest(digest, account["password_hash"]):
            raise ApiError(401, "Tên tài khoản hoặc mật khẩu chưa đúng.")
        with self.connect(write=True) as db:
            return self.new_session(db, account["owner"])

    def logout(self, token):
        if token:
            with self.connect(write=True) as db:
                db.execute("DELETE FROM account_sessions WHERE digest = ?", (session_digest(token),))

    def find_people(self, query):
        term = search_key(query[:100].strip().lstrip("@"))
        if not term:
            return []
        with self.connect() as db:
            return [dict(row) for row in db.execute("""
                SELECT username, display_name FROM accounts WHERE instr(username, ?) > 0 OR instr(search_name, ?) > 0
                ORDER BY username = ? DESC, search_name, username LIMIT 20
            """, (term, term, term))]

    @staticmethod
    def relationship(db, viewer, person):
        if not viewer:
            return "guest"
        if viewer == person:
            return "self"
        row = db.execute("""
            SELECT EXISTS(SELECT 1 FROM follows WHERE follower = ? AND followed = ?) AS following,
                   EXISTS(SELECT 1 FROM follows WHERE follower = ? AND followed = ?) AS follower
        """, (viewer, person, person, viewer)).fetchone()
        return QuizStore.follow_status(row["following"], row["follower"])

    @staticmethod
    def follow_status(following, follower):
        if following and follower:
            return "friend"
        if following:
            return "following"
        return "follower" if follower else "none"

    def friends(self, token):
        groups = {"friends": [], "following": [], "followers": []}
        with self.connect() as db:
            rows = db.execute("""
                WITH contacts AS (
                    SELECT followed AS owner, 1 AS following, 0 AS follower FROM follows WHERE follower = ?
                    UNION ALL
                    SELECT follower, 0, 1 FROM follows WHERE followed = ?
                )
                SELECT a.username, a.display_name, MAX(c.following) AS following, MAX(c.follower) AS follower
                FROM contacts c JOIN accounts a ON a.owner = c.owner GROUP BY a.owner
                ORDER BY a.search_name, a.username
            """, (token, token))
            for row in rows:
                status = self.follow_status(row["following"], row["follower"])
                contact = {"username": row["username"], "display_name": row["display_name"], "relationship": status}
                if row["following"]:
                    groups["following"].append(contact)
                if row["follower"]:
                    groups["followers"].append(contact)
                if status == "friend":
                    groups["friends"].append(contact)
        return groups

    def set_follow(self, token, username, following):
        if not isinstance(following, bool):
            raise ApiError(400, "Thao tác theo dõi không hợp lệ.")
        with self.connect(write=True) as db:
            target = db.execute("SELECT owner FROM accounts WHERE username = ?", (username,)).fetchone()
            if not target:
                raise ApiError(404, "Không tìm thấy trang cá nhân này.")
            person = target["owner"]
            if token == person:
                raise ApiError(400, "Bạn không thể theo dõi chính mình.")
            if following:
                db.execute("INSERT INTO follows VALUES (?, ?) ON CONFLICT(follower, followed) DO NOTHING", (token, person))
            else:
                db.execute("DELETE FROM follows WHERE follower = ? AND followed = ?", (token, person))
            return self.relationship(db, token, person)

    def public_profile(self, username, viewer=None):
        with self.connect() as db:
            person = db.execute("SELECT owner, username, display_name FROM accounts WHERE username = ?", (username,)).fetchone()
            if not person:
                raise ApiError(404, "Không tìm thấy trang cá nhân này.")
            quizzes = [dict(row) for row in db.execute("""
                SELECT z.id, z.title, z.thpt, z.subject, z.grade_level, z.topic, COUNT(q.id) AS total,
                       (SELECT COUNT(*) FROM attempts a WHERE a.quiz = z.id) AS plays
                FROM quizzes z JOIN questions q ON q.quiz = z.id AND q.deleted = 0
                WHERE z.owner = ? AND z.profile_published = 1 GROUP BY z.id ORDER BY z.created DESC, z.rowid DESC
            """, (person["owner"],))]
            status = self.relationship(db, viewer, person["owner"])
        return {"username": person["username"], "display_name": person["display_name"], "quizzes": quizzes, "relationship": status}

    def save_import(self, token, filename, groups):
        base_title = re.sub(r"[-_]+", " ", Path(filename).stem).strip() or "Đề trắc nghiệm"
        uuids = []
        with self.connect(write=True) as db:
            for group in groups:
                quiz_id = secrets.token_urlsafe(12)
                code = group["code"]
                title = group.get("title") or (base_title[:105].strip() + (f" · Mã {code}" if code else ""))
                db.execute("INSERT INTO quizzes(id, owner, title, code, filename, thpt) VALUES (?, ?, ?, ?, ?, ?)",
                           (quiz_id, token, title, code, filename, group["thpt"]))
                db.executemany("""
                    INSERT INTO questions(quiz, number, source_number, kind, pages, label, image, answer, answer_page,
                                          content, suggested_answer)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, [(quiz_id, position, q["number"], q["kind"], json.dumps(q["pages"]), q["label"], q["image"],
                       q.get("answer"), q.get("answer_page"), json.dumps(q["content"]) if "content" in q else None,
                       q.get("suggested_answer"))
                       for position, q in enumerate(group["questions"], 1)])
                uuids.append(quiz_id)
        return uuids

    def summary(self, token):
        self.finish_expired_runs(token)
        with self.connect() as db:
            quizzes = [dict(row) for row in db.execute("""
                SELECT z.id, z.title, z.code, z.published, z.profile_published, z.thpt, z.owner = ? AS mine,
                       z.subject, z.grade_level, z.topic, bookmark.saved_at,
                       author.username AS author_username, author.display_name AS author_name,
                       (SELECT COUNT(*) FROM questions q WHERE q.quiz = z.id AND q.deleted = 0) AS total,
                       (SELECT COUNT(*) FROM questions q WHERE q.quiz = z.id AND q.deleted = 0 AND q.answer IS NOT NULL) AS ready,
                       CASE WHEN bookmark.saved_at IS NOT NULL THEN
                           (SELECT COUNT(*) FROM questions q WHERE q.quiz = z.id AND q.deleted = 0 AND q.kind = 'mcq' AND q.answer IS NOT NULL)
                       END AS mcq_ready,
                       (SELECT COUNT(*) FROM attempts a WHERE a.quiz = z.id) AS plays
                FROM quizzes z LEFT JOIN accounts author ON author.owner = z.owner
                LEFT JOIN saved_quizzes bookmark ON bookmark.quiz = z.id AND bookmark.player = ?
                WHERE z.deleted = 0 AND (z.owner = ? OR z.published = 1 OR (bookmark.saved_at IS NOT NULL AND z.profile_published = 1))
                ORDER BY z.created DESC, z.rowid DESC
            """, (token, token, token))]
            attempts = [dict(row) for row in db.execute("""
                SELECT a.id, a.quiz, a.correct, a.total, a.created, a.mode, z.title, z.thpt, a.review IS NOT NULL AS review_available,
                       COALESCE(a.score, ROUND(10.0 * a.correct / a.total, 2)) AS score,
                       COALESCE(a.max_score, 10) AS max_score
                FROM attempts a JOIN quizzes z ON z.id = a.quiz
                WHERE a.player = ? ORDER BY a.id DESC
            """, (token,))]
            account = self.account_details(db, token)
            can_unpublish_community = self.can_unpublish_community(db, token)
        community = []
        saved = []
        for quiz in quizzes:
            username = quiz.pop("author_username")
            name = quiz.pop("author_name")
            if quiz["published"] or quiz["saved_at"] is not None:
                public_quiz = {key: value for key, value in quiz.items() if key != "ready"}
                public_quiz["author"] = ({"username": username, "display_name": name}
                                         if username and (quiz["published"] or quiz["profile_published"]) else None)
                if quiz["published"]:
                    community.append(public_quiz)
                if quiz["saved_at"] is not None:
                    saved.append(quiz if quiz["mine"] else public_quiz)
        return {"account": account, "personal": [q for q in quizzes if q["mine"]],
                "community": community, "can_unpublish_community": can_unpublish_community,
                "attempts": attempts, "saved": sorted(saved, key=lambda q: q["saved_at"], reverse=True)}

    def set_saved(self, quiz_id, token, saved):
        if not isinstance(saved, bool):
            raise ApiError(400, "Thao tác lưu đề không hợp lệ.")
        with self.connect(write=True) as db:
            if saved:
                self.quiz(db, quiz_id, token)
                db.execute("""
                    INSERT INTO saved_quizzes VALUES (?, ?, ?) ON CONFLICT(player, quiz) DO NOTHING
                """, (token, quiz_id, time.time_ns() // 1_000_000))
            else:
                db.execute("DELETE FROM saved_quizzes WHERE player = ? AND quiz = ?", (token, quiz_id))

    @staticmethod
    def quiz(db, quiz_id, token, owner_only=False):
        quiz = db.execute("SELECT * FROM quizzes WHERE id = ? AND deleted = 0", (quiz_id,)).fetchone()
        if quiz is None or (quiz["owner"] != token and (owner_only or not (quiz["published"] or quiz["profile_published"]))):
            raise ApiError(404, "Không tìm thấy đề này.")
        return quiz

    def public_quiz_title(self, quiz_id):
        with self.connect() as db:
            row = db.execute("SELECT title FROM quizzes WHERE id = ? AND (published = 1 OR profile_published = 1)",
                             (quiz_id,)).fetchone()
        return row["title"] if row else None

    @staticmethod
    def question_details(db, quiz_id, edit=False, *, include_deleted=False, review=False):
        columns = "id, COALESCE(source_number, number) AS number, kind, pages, label, content"
        if edit:
            columns += ", answer, answer_page, suggested_answer"
        if edit or review:
            columns += ", explanation, explanation_answer"
        questions = []
        for row in db.execute(f"SELECT {columns} FROM questions WHERE quiz = ? AND (deleted = 0 OR ?) ORDER BY questions.number",
                              (quiz_id, include_deleted)):
            question = dict(row)
            question["pages"] = json.loads(question["pages"])
            content = question.pop("content")
            if content:
                generated = json.loads(content)
                generated["items"] = [image_item(question["kind"], item, index) for index, item in enumerate(generated["items"])]
                question["content"] = generated
            if edit and not question["suggested_answer"]:
                del question["suggested_answer"]
            if edit:
                bound_answer = question.pop("explanation_answer")
                question["explanation_stale"] = bound_answer is not None and bound_answer != question["answer"]
            questions.append(question)
        return questions

    def detail(self, quiz_id, token, edit=False):
        with self.connect() as db:
            quiz = self.quiz(db, quiz_id, token, edit)
            questions = self.question_details(db, quiz_id, edit)
            if not edit and not (quiz["published"] or quiz["profile_published"]):
                self.require_answers(db, quiz_id, "Cần hoàn tất đáp án trước khi tự luyện.")
            points = json.loads(quiz["part_points"] or "null")
            points_valid = points is None or valid_part_points(questions, points)
            if not edit and not points_valid:
                raise ApiError(409, "Hãy cập nhật phân bổ điểm cho các phần đang có câu hỏi.")
            author = self.account_details(db, quiz["owner"]) if quiz["published"] or quiz["profile_published"] else None
        result = {key: quiz[key] for key in ("id", "title", "code", "published", "profile_published", "thpt", "exam_minutes", *QUIZ_CLASSIFICATION)}
        result["author"] = author
        result.update(max_score=10, part_points=points, part_points_valid=points_valid)
        if edit:
            result["filename"] = quiz["filename"]
        result["questions"] = questions
        return result

    def image(self, quiz_id, question_id, token):
        with self.connect() as db:
            self.quiz(db, quiz_id, token)
            row = db.execute("SELECT image FROM questions WHERE quiz = ? AND id = ? AND deleted = 0", (quiz_id, question_id)).fetchone()
            if row is None or not row["image"]:
                raise ApiError(404, "Không tìm thấy câu hỏi.")
            return row["image"]

    @staticmethod
    def require_answers(db, quiz_id, message):
        counts = db.execute("SELECT COUNT(*) AS total, COUNT(answer) AS ready FROM questions WHERE quiz = ? AND deleted = 0",
                            (quiz_id,)).fetchone()
        if not counts["total"] or counts["ready"] != counts["total"]:
            raise ApiError(409, message)

    def quiz_for_answers(self, db, quiz_id, token):
        quiz = self.quiz(db, quiz_id, token, True)
        if quiz["published"] or quiz["profile_published"]:
            raise ApiError(409, "Đáp án của đề đã đăng được giữ cố định để các lượt làm dùng cùng một đáp án.")
        return quiz

    def preview_answer_key(self, quiz_id, token, data, from_image=False):
        with self.connect() as db:
            quiz = self.quiz_for_answers(db, quiz_id, token)
            questions = self.question_details(db, quiz_id, edit=True)
        if from_image:
            kinds = {question["kind"] for question in questions}
            default_kind = next(iter(kinds)) if len(kinds) == 1 else MCQ
            try:
                key = import_image_answer_key(data, quiz["code"], default_kind)
            except PdfImportError as error:
                raise ApiError(422, str(error)) from error
        else:
            key = parse_pdf(data, import_answer_key, quiz["code"])
        occurrences = Counter((question["kind"], question["number"]) for question in questions)
        pending = [question for question in questions if question["answer"] is None]
        matched = []
        for question in pending:
            position = (question["kind"], question["number"])
            if occurrences[position] == 1 and position in key:
                answer, page = key[position]
                matched.append({"id": question["id"], "kind": question["kind"], "number": question["number"],
                                "answer": answer, "page": page})
        if not matched:
            raise ApiError(422, "Không ghép được đáp án nào với các câu còn thiếu. Hãy kiểm tra đúng đề, phần và số câu.")
        return {"answers": matched, "pending": len(pending), "ignored": len(key) - len(matched)}

    def confirm_answer_key(self, quiz_id, token, answers, confirmed):
        if confirmed is not True or not isinstance(answers, dict) or not answers:
            raise ApiError(400, "Hãy chọn và xác nhận các đáp án đã đọc được.")
        with self.connect(write=True) as db:
            self.quiz_for_answers(db, quiz_id, token)
            questions = {str(row["id"]): row for row in db.execute(
                "SELECT id, kind, answer FROM questions WHERE quiz = ? AND deleted = 0", (quiz_id,))}
            if answers.keys() - questions.keys():
                raise ApiError(400, "Bảng đáp án chứa câu hỏi không thuộc đề này.")
            updates = []
            for identifier, value in answers.items():
                question = questions[identifier]
                answer = normalize_answer(question["kind"], value)
                if answer is None:
                    raise ApiError(400, "Bảng đáp án có câu sai định dạng. Hãy kiểm tra lại trước khi xác nhận.")
                if question["answer"] is None:
                    updates.append((answer, question["id"]))
                elif question["answer"] != answer:
                    raise ApiError(409, "Một câu đã có đáp án khác. Hãy đọc lại bảng đáp án để cập nhật danh sách.")
            db.executemany("""
                UPDATE questions SET answer = ?1, suggested_answer = NULL,
                    explanation_answer = COALESCE(explanation_answer, CASE WHEN explanation <> '' THEN ?1 END) WHERE id = ?2
            """, updates)
        return {"saved": len(updates)}

    def save_answer_table(self, quiz_id, token, answers):
        if not isinstance(answers, dict) or not answers:
            raise ApiError(400, "Hãy chọn ít nhất một đáp án để lưu.")
        with self.connect(write=True) as db:
            self.quiz(db, quiz_id, token, True)
            questions = {str(row["id"]): row for row in db.execute(
                "SELECT id, kind, answer FROM questions WHERE quiz = ? AND deleted = 0", (quiz_id,))}
            if answers.keys() - questions.keys():
                raise ApiError(400, "Bảng đáp án chứa câu hỏi không thuộc đề này.")
            updates = []
            replaces_saved_answer = False
            for identifier, change in answers.items():
                if not isinstance(change, dict) or "previous_answer" not in change:
                    raise ApiError(400, "Bảng đáp án không hợp lệ.")
                question = questions[identifier]
                answer = normalize_answer(question["kind"], change.get("answer"))
                if answer is None:
                    raise ApiError(400, "Bảng đáp án có câu sai định dạng. Hãy kiểm tra lại trước khi lưu.")
                current = question["answer"]
                if current == answer:
                    continue
                if current != change["previous_answer"]:
                    raise ApiError(409, "Một đáp án đã thay đổi. Hãy tải lại trang để xem bảng mới nhất trước khi sửa.")
                updates.append((answer, question["id"]))
                replaces_saved_answer |= current is not None

            if replaces_saved_answer:
                # Unfinished runs keep the key they started with, even across multiple edits.
                snapshot = json.dumps({identifier: row["answer"] for identifier, row in questions.items()})
                for table in ("timed_runs", "quick_runs"):
                    db.execute(f"""
                        UPDATE {table} SET answer_key = ?
                        WHERE quiz = ? AND result IS NULL AND answer_key IS NULL
                    """, (snapshot, quiz_id))
            db.executemany("""
                UPDATE questions SET answer = ?1, answer_page = NULL, suggested_answer = NULL,
                    explanation_answer = COALESCE(explanation_answer, CASE WHEN explanation <> '' THEN ?1 END) WHERE id = ?2
            """, updates)
        return {"saved": len(updates)}

    def save_explanation(self, quiz_id, token, question_id, explanation):
        if type(question_id) is not int or not 1 <= question_id < 10**18:
            raise ApiError(404, "Không tìm thấy câu hỏi trong đề.")
        if not isinstance(explanation, str) or len(explanation) > 2000:
            raise ApiError(400, "Lời giải dài tối đa 2.000 ký tự.")
        explanation = explanation.strip()
        with self.connect(write=True) as db:
            self.quiz(db, quiz_id, token, True)
            saved = db.execute("""
                UPDATE questions SET explanation = ?1, explanation_answer = CASE WHEN ?1 <> '' THEN answer END
                WHERE quiz = ?2 AND id = ?3 AND deleted = 0
            """, (explanation, quiz_id, question_id)).rowcount
            if not saved:
                raise ApiError(404, "Không tìm thấy câu hỏi trong đề.")
        return {"explanation": explanation}

    def rename(self, quiz_id, token, title):
        if not isinstance(title, str) or not 1 <= len(title.strip()) <= 150:
            raise ApiError(400, "Nhập tên đề từ 1 đến 150 ký tự.")
        with self.connect(write=True) as db:
            self.quiz(db, quiz_id, token, True)
            db.execute("UPDATE quizzes SET title = ? WHERE id = ?", (title.strip(), quiz_id))

    def set_exam_minutes(self, quiz_id, token, minutes):
        if type(minutes) is not int or not 1 <= minutes <= 180:
            raise ApiError(400, "Thời gian thi cần từ 1 đến 180 phút.")
        with self.connect(write=True) as db:
            self.quiz(db, quiz_id, token, True)
            db.execute("UPDATE quizzes SET exam_minutes = ? WHERE id = ?", (minutes, quiz_id))

    def set_classification(self, quiz_id, token, payload):
        values = {}
        for key, (label, limit) in QUIZ_CLASSIFICATION.items():
            if key not in payload:
                continue
            raw = payload[key]
            if not isinstance(raw, str):
                raise ApiError(400, f"Hãy nhập {label.lower()} bằng chữ hoặc số.")
            value = unicodedata.normalize("NFC", raw.strip())
            if len(value) > limit or any(not character.isprintable() for character in value):
                raise ApiError(400, f"{label} cần nằm trên một dòng và tối đa {limit} ký tự.")
            values[key] = value
        if not values:
            raise ApiError(400, "Hãy gửi ít nhất một mục phân loại đề.")
        with self.connect(write=True) as db:
            quiz = self.quiz(db, quiz_id, token, True)
            for key, choices in CLASSIFICATION_CHOICES.items():
                if key in values and values[key] and values[key] != quiz[key] and values[key] not in choices:
                    label, _ = QUIZ_CLASSIFICATION[key]
                    raise ApiError(400, f"Hãy chọn {label.lower()} trong danh sách.")
            subject, grade_level, topic = (values.get(key, quiz[key]) for key in QUIZ_CLASSIFICATION)
            db.execute("UPDATE quizzes SET subject = ?, grade_level = ?, topic = ? WHERE id = ?",
                       (subject, grade_level, topic, quiz_id))

    @staticmethod
    def question_kinds(db, quiz_id):
        return db.execute("SELECT DISTINCT kind FROM questions WHERE quiz = ? AND deleted = 0", (quiz_id,))

    def quiz_part_points(self, db, quiz):
        points = json.loads(quiz["part_points"] or "null")
        if points is not None and not valid_part_points(self.question_kinds(db, quiz["id"]), points):
            raise ApiError(409, "Hãy cập nhật phân bổ điểm cho các phần đang có câu hỏi.")
        return points

    def set_part_points(self, quiz_id, token, points):
        with self.connect(write=True) as db:
            quiz = self.quiz(db, quiz_id, token, True)
            if quiz["published"] or quiz["profile_published"]:
                raise ApiError(409, "Hãy gỡ đề khỏi nơi đã đăng trước khi sửa phân bổ điểm.")
            if not valid_part_points(self.question_kinds(db, quiz_id), points):
                raise ApiError(400, "Nhập điểm cho mỗi phần có câu hỏi sao cho tổng đúng 10 điểm.")
            db.execute("""
                UPDATE timed_runs SET part_points = ? WHERE quiz = ? AND result IS NULL AND part_points IS NULL
            """, (quiz["part_points"] or "null", quiz_id))
            db.execute("UPDATE quizzes SET part_points = ? WHERE id = ?", (json.dumps(points), quiz_id))

    def confirm(self, quiz_id, question_id, token, value, confirmed):
        if confirmed is not True:
            raise ApiError(400, "Hãy xác nhận đáp án.")
        with self.connect(write=True) as db:
            self.quiz_for_answers(db, quiz_id, token)
            question = db.execute("SELECT kind, answer FROM questions WHERE quiz = ? AND id = ? AND deleted = 0",
                                  (quiz_id, question_id)).fetchone()
            if not question:
                raise ApiError(404, "Không tìm thấy câu hỏi.")
            if question["answer"]:
                raise ApiError(409, "Câu này đã có đáp án.")
            answer = normalize_answer(question["kind"], value)
            if answer is None:
                raise ApiError(400, "Hãy nhập đầy đủ đáp án đúng theo dạng câu hỏi.")
            db.execute("""
                UPDATE questions SET answer = ?1, suggested_answer = NULL,
                    explanation_answer = COALESCE(explanation_answer, CASE WHEN explanation <> '' THEN ?1 END) WHERE id = ?2
            """, (answer, question_id))

    def set_community_visibility(self, quiz_id, token, visible):
        with self.connect(write=True) as db:
            moderator = not visible and self.can_unpublish_community(db, token)
            quiz = self.quiz(db, quiz_id, token, owner_only=not moderator)
            if quiz["owner"] != token and not quiz["published"]:
                raise ApiError(404, "Không tìm thấy đề này.")
            if visible:
                self.require_answers(db, quiz_id, "Hãy xác nhận đáp án cho tất cả câu hỏi trước khi đăng.")
                self.quiz_part_points(db, quiz)
            db.execute("UPDATE quizzes SET published = ? WHERE id = ?", (visible, quiz_id))

    @staticmethod
    def community_discussion(db, quiz_id):
        if not db.execute("SELECT 1 FROM quizzes WHERE id = ? AND published = 1 AND deleted = 0", (quiz_id,)).fetchone():
            raise ApiError(404, "Bình luận dành cho đề đang đăng trên Cộng đồng.")

    @staticmethod
    def comment_data(row, token):
        counts = json.loads(row["reaction_counts"])
        choice = row["reaction_choice"]
        return {"id": str(row["id"]), "body": row["body"], "created": row["created"], "mine": row["owner"] == token,
                "author": {"username": row["username"], "display_name": row["display_name"]},
                "likes": counts.get("like", 0), "liked": choice == "like", "reactions": {"counts": counts, "mine": choice}}

    @staticmethod
    def discussion_parent(db, quiz, parent):
        if parent is None:
            return None
        if not isinstance(parent, str) or not re.fullmatch(r"[0-9]{1,19}", parent) or not db.execute(
            "SELECT 1 FROM quiz_comments WHERE quiz = ? AND id = ? AND parent IS NULL", (quiz, parent)
        ).fetchone():
            raise ApiError(404, "Không tìm thấy bình luận gốc.")
        return parent

    def quiz_comments(self, quiz_id, token, before, parent=None):
        if before and not re.fullmatch(r"[0-9]{1,19}", before):
            raise ApiError(400, "Không tìm thấy trang bình luận.")
        boundary = int(before) if before else 2**63 - 1
        if boundary > 2**63 - 1:
            raise ApiError(400, "Không tìm thấy trang bình luận.")
        with self.connect() as db:
            self.community_discussion(db, quiz_id)
            parent = self.discussion_parent(db, quiz_id, parent)
            rows = db.execute("""
                SELECT c.id, c.owner, c.body, c.created, a.username, a.display_name,
                    (SELECT json_group_object(choice, total) FROM (
                        SELECT choice, COUNT(*) AS total FROM quiz_comment_votes WHERE comment = c.id GROUP BY choice
                    )) AS reaction_counts,
                    (SELECT choice FROM quiz_comment_votes WHERE comment = c.id AND owner = ?) AS reaction_choice
                FROM quiz_comments c JOIN accounts a USING (owner)
                WHERE c.quiz = ? AND c.parent IS ? AND c.id < ? ORDER BY c.id DESC LIMIT 21
            """, (token, quiz_id, parent, boundary)).fetchall()
        return {"comments": [self.comment_data(row, token) for row in rows[:20]],
                "next_before": str(rows[19]["id"]) if len(rows) > 20 else None}

    def add_quiz_comment(self, quiz_id, token, body, parent=None):
        if not isinstance(body, str) or not 1 <= len(body.strip()) <= 1000:
            raise ApiError(400, "Nhập bình luận từ 1 đến 1.000 ký tự.")
        with self.connect(write=True) as db:
            self.community_discussion(db, quiz_id)
            parent = self.discussion_parent(db, quiz_id, parent)
            inserted = db.execute("INSERT INTO quiz_comments(quiz, owner, body, parent) VALUES (?, ?, ?, ?) RETURNING *",
                                  (quiz_id, token, body.strip(), parent)).fetchone()
            return {"comment": self.comment_data({**dict(inserted), **self.account_details(db, token),
                                                  "reaction_counts": "{}", "reaction_choice": None}, token)}

    def remove_quiz_comment(self, quiz_id, token, comment_id, parent=None):
        if not isinstance(comment_id, str) or not re.fullmatch(r"[0-9]{1,19}", comment_id):
            raise ApiError(404, "Không tìm thấy bình luận.")
        with self.connect(write=True) as db:
            self.community_discussion(db, quiz_id)
            parent = self.discussion_parent(db, quiz_id, parent)
            existing = db.execute("SELECT owner FROM quiz_comments WHERE quiz = ? AND id = ? AND parent IS ?", (quiz_id, comment_id, parent)).fetchone()
            if existing is not None:
                if existing["owner"] != token:
                    raise ApiError(403, "Bạn chỉ có thể xóa bình luận của mình.")
                db.execute("DELETE FROM quiz_comments WHERE quiz = ? AND id = ?", (quiz_id, comment_id))
        return {"ok": True}

    def like_quiz_comment(self, quiz_id, token, comment_id, liked, parent=None):
        if not isinstance(liked, bool):
            raise ApiError(400, "Lượt thích không hợp lệ.")
        result = self.react_to_comment(quiz_id, token, comment_id, "like" if liked else None, parent)
        return {"likes": result["counts"].get("like", 0), "liked": liked}

    def react_to_comment(self, quiz_id, token, comment_id, choice, parent=None):
        if choice is not None and choice not in QUIZ_REACTIONS:
            raise ApiError(400, "Cảm xúc không hợp lệ.")
        if not isinstance(comment_id, str) or not re.fullmatch(r"[0-9]{1,19}", comment_id):
            raise ApiError(404, "Không tìm thấy bình luận.")
        with self.connect(write=True) as db:
            self.community_discussion(db, quiz_id)
            parent = self.discussion_parent(db, quiz_id, parent)
            if not db.execute("SELECT 1 FROM quiz_comments WHERE quiz = ? AND id = ? AND parent IS ?",
                              (quiz_id, comment_id, parent)).fetchone():
                raise ApiError(404, "Không tìm thấy bình luận.")
            if choice is None:
                db.execute("DELETE FROM quiz_comment_votes WHERE comment = ? AND owner = ?", (comment_id, token))
            else:
                db.execute("""INSERT INTO quiz_comment_votes(comment, owner, choice) VALUES (?, ?, ?)
                    ON CONFLICT(comment, owner) DO UPDATE SET choice = excluded.choice""", (comment_id, token, choice))
            counts = dict(db.execute("SELECT choice, COUNT(*) FROM quiz_comment_votes WHERE comment = ? GROUP BY choice", (comment_id,)))
        return {"counts": counts, "mine": choice}

    def quiz_reactions(self, quiz_id, token, payload=None):
        with self.connect(write=payload is not None) as db:
            self.community_discussion(db, quiz_id)
            if payload is not None:
                choice = payload.get("reaction")
                if "reaction" not in payload or (choice is not None and choice not in QUIZ_REACTIONS):
                    raise ApiError(400, "Cảm xúc không hợp lệ.")
                if choice is None:
                    db.execute("DELETE FROM quiz_votes WHERE quiz = ? AND owner = ?", (quiz_id, token))
                else:
                    db.execute("""INSERT INTO quiz_votes(quiz, owner, choice) VALUES (?, ?, ?)
                        ON CONFLICT(quiz, owner) DO UPDATE SET choice = excluded.choice""", (quiz_id, token, choice))
            counts = dict(db.execute("SELECT choice, COUNT(*) FROM quiz_votes WHERE quiz = ? GROUP BY choice", (quiz_id,)))
            vote = db.execute("SELECT choice FROM quiz_votes WHERE quiz = ? AND owner = ?", (quiz_id, token)).fetchone()
        return {"counts": counts, "mine": vote[0] if vote else None}

    def delete_quiz(self, quiz_id, token):
        with self.connect(write=True) as db:
            quiz = db.execute("SELECT owner FROM quizzes WHERE id = ?", (quiz_id,)).fetchone()
            if not quiz or quiz["owner"] != token:
                raise ApiError(404, "Không tìm thấy đề này.")
            db.execute("UPDATE quizzes SET deleted = 1, published = 0, profile_published = 0 WHERE id = ?", (quiz_id,))
            db.execute("UPDATE questions SET explanation = '', explanation_answer = NULL WHERE quiz = ?", (quiz_id,))
            db.execute("DELETE FROM quiz_comments WHERE quiz = ?", (quiz_id,))
            db.execute("DELETE FROM quiz_votes WHERE quiz = ?", (quiz_id,))
            db.execute("DELETE FROM saved_quizzes WHERE quiz = ?", (quiz_id,))
            db.execute("DELETE FROM timed_runs WHERE quiz = ? AND result IS NULL", (quiz_id,))
            db.execute("DELETE FROM quick_runs WHERE quiz = ? AND result IS NULL", (quiz_id,))

    def remove_question(self, quiz_id, token, question_id):
        if type(question_id) is not int or not 1 <= question_id < 10**18:
            raise ApiError(404, "Không tìm thấy câu hỏi.")
        with self.connect(write=True) as db:
            quiz = self.quiz(db, quiz_id, token, True)
            if quiz["published"] or quiz["profile_published"]:
                raise ApiError(409, "Hãy gỡ đề khỏi nơi đã đăng trước khi xóa câu hỏi.")
            changed = db.execute("UPDATE questions SET deleted = 1, explanation = '', explanation_answer = NULL WHERE quiz = ? AND id = ? AND deleted = 0",
                                 (quiz_id, question_id)).rowcount
            if changed:
                db.execute("DELETE FROM timed_runs WHERE quiz = ? AND result IS NULL", (quiz_id,))
                db.execute("DELETE FROM quick_runs WHERE quiz = ? AND result IS NULL", (quiz_id,))

    def set_profile_visibility(self, quiz_id, token, visible):
        if not isinstance(visible, bool):
            raise ApiError(400, "Cần chọn hiển thị hoặc gỡ đề khỏi trang cá nhân.")
        with self.connect(write=True) as db:
            quiz = self.quiz(db, quiz_id, token, True)
            if not self.account_details(db, token):
                raise ApiError(401, "Đăng nhập để đăng đề lên trang cá nhân.")
            if visible:
                self.require_answers(db, quiz_id, "Hãy xác nhận đáp án cho tất cả câu hỏi trước khi đăng.")
                self.quiz_part_points(db, quiz)
            db.execute("UPDATE quizzes SET profile_published = ? WHERE id = ?", (visible, quiz_id))

    @staticmethod
    def first_score_row(db, quiz_id, token):
        row = db.execute("""
            SELECT COALESCE(a.score, ROUND(10.0 * a.correct / a.total, 2)) AS score, COALESCE(a.max_score, 10) AS max_score,
                   CASE WHEN s.show_name THEN p.display_name END AS display_name
            FROM quiz_first_scores s JOIN attempts a ON s.attempt = a.id JOIN accounts p ON p.owner = s.player
            WHERE s.quiz = ? AND s.player = ?
        """, (quiz_id, token)).fetchone()
        return dict(row) if row else None

    @staticmethod
    def first_full_attempt(db, quiz_id, token):
        return db.execute("SELECT id FROM attempts WHERE quiz = ? AND player = ? AND mode != 'quick' ORDER BY id LIMIT 1",
                          (quiz_id, token)).fetchone()

    def record_first_score(self, db, quiz_id, token, visibility, just_submitted=None):
        if visibility not in ('anonymous', 'named'):
            raise ApiError(400, "Hãy chọn ẩn danh hoặc hiện tên hiển thị.")
        published = db.execute("SELECT attempt FROM quiz_first_scores WHERE quiz = ? AND player = ?", (quiz_id, token)).fetchone()
        if published:
            if just_submitted is None:
                db.execute("UPDATE quiz_first_scores SET show_name = ? WHERE quiz = ? AND player = ?",
                           (visibility == 'named', quiz_id, token))
            return
        first = self.first_full_attempt(db, quiz_id, token)
        if not first:
            raise ApiError(409, "Bạn chưa nộp bài làm đầy đủ cho đề này.")
        if just_submitted is None or first["id"] == just_submitted:
            db.execute("INSERT INTO quiz_first_scores VALUES (?, ?, ?, ?)", (quiz_id, token, first["id"], visibility == 'named'))

    def first_score_settings(self, quiz_id, token, visibility=None, *, save=False):
        with self.connect(write=save) as db:
            self.community_discussion(db, quiz_id)
            if save:
                self.record_first_score(db, quiz_id, token, visibility)
            return {"entry": self.first_score_row(db, quiz_id, token)}

    def list_first_scores(self, quiz_id, before):
        if before and not re.fullmatch(r"[0-9]{1,18}", before):
            raise ApiError(400, "Không tìm thấy trang điểm lần đầu.")
        with self.connect() as db:
            self.community_discussion(db, quiz_id)
            rows = db.execute("""
                SELECT a.id AS cursor, COALESCE(a.score, ROUND(10.0 * a.correct / a.total, 2)) AS score,
                       COALESCE(a.max_score, 10) AS max_score,
                       CASE WHEN s.show_name THEN p.display_name END AS display_name
                FROM quiz_first_scores s JOIN attempts a ON s.attempt = a.id JOIN accounts p ON p.owner = s.player
                WHERE s.quiz = ? AND (? IS NULL OR a.id < ?) ORDER BY a.id DESC LIMIT 21
            """, (quiz_id, before or None, before or None)).fetchall()
        entries = [dict(row) for row in rows[:20]]
        cursors = [entry.pop("cursor") for entry in entries]
        return {"entries": entries, "next_before": str(cursors[-1]) if len(rows) > 20 else None}

    def grade(self, quiz_id, token, selected, visibility=None, *, offer_first_score=False):
        if not isinstance(selected, dict) or not selected:
            raise ApiError(400, "Hãy trả lời ít nhất một câu trước khi nộp bài.")
        with self.connect(write=True) as db:
            quiz = self.quiz(db, quiz_id, token)
            result = self.save_attempt(db, quiz, token, selected)
            if visibility is not None and quiz["published"]:
                self.record_first_score(db, quiz_id, token, visibility, result["attempt_id"])
            elif offer_first_score and quiz["published"]:
                result["first_score_prompt"] = self.first_full_attempt(db, quiz_id, token)["id"] == result["attempt_id"]
            return result

    def saved_mcq_ids(self, db, token, quiz_id, count):
        if type(count) is not int or not 5 <= count <= 10:
            raise ApiError(400, "Hãy chọn từ 5 đến 10 câu.")
        self.quiz(db, quiz_id, token)
        if not db.execute("SELECT 1 FROM saved_quizzes WHERE player = ? AND quiz = ?", (token, quiz_id)).fetchone():
            raise ApiError(409, "Hãy lưu đề trước khi luyện nhanh.")
        question_ids = [row["id"] for row in db.execute(
            "SELECT id FROM questions WHERE quiz = ? AND deleted = 0 AND kind = ? AND answer IS NOT NULL", (quiz_id, MCQ))]
        if len(question_ids) < count:
            raise ApiError(409, f"Đề này chỉ có {len(question_ids)} câu A/B/C/D có đáp án. Hãy giảm số câu hoặc chọn đề khác.")
        return question_ids

    def start_quick_run(self, token, quiz_id, count):
        if not isinstance(quiz_id, str):
            raise ApiError(400, "Hãy chọn một đề đã lưu.")
        with self.connect(write=True) as db:
            question_ids = self.saved_mcq_ids(db, token, quiz_id, count)
            identifier = secrets.token_urlsafe(12)
            db.execute("""
                INSERT INTO quick_runs(player, quiz, id, question_ids) VALUES (?, ?, ?, ?)
                ON CONFLICT(player, quiz) DO UPDATE SET id = excluded.id, question_ids = excluded.question_ids,
                    result = NULL, answer_key = NULL
            """, (token, quiz_id, identifier, json.dumps(sample(question_ids, count))))
        return {"id": identifier}

    def quick_run(self, token, identifier, payload=None):
        with self.connect(write=payload is not None) as db:
            run = db.execute("SELECT * FROM quick_runs WHERE id = ? AND player = ?", (identifier, token)).fetchone()
            if run is None:
                raise ApiError(404, "Không tìm thấy lượt luyện này. Hãy tạo một lượt mới trong Đề đã lưu.")
            quiz = self.quiz(db, run["quiz"], token)
            ids = set(json.loads(run["question_ids"]))
            result = json.loads(run["result"]) if run["result"] else None
            if payload is None:
                questions = [question for question in self.question_details(db, quiz["id"], include_deleted=result is not None)
                             if question["id"] in ids]
                return {"quiz": {"id": quiz["id"], "title": quiz["title"], "max_score": 10,
                                 "questions": questions, **{key: quiz[key] for key in QUIZ_CLASSIFICATION}},
                        "result": result}
            if result is not None:
                return result
            selected = payload.get("answers")
            if not isinstance(selected, dict) or not selected:
                raise ApiError(400, "Hãy trả lời ít nhất một câu trước khi nộp bài.")
            result = self.save_attempt(db, quiz, token, selected, "quick", question_ids=ids, answer_key=run["answer_key"])
            db.execute("UPDATE quick_runs SET result = ?, answer_key = NULL WHERE id = ?", (json.dumps(result), identifier))
            return result

    def save_attempt(self, db, quiz, token, selected, mode="practice", *, question_ids=None, answer_key=None, timed_points=None):
        if question_ids is None:
            self.require_answers(db, quiz["id"], "Đề này chưa đủ đáp án để chấm điểm.")
        rows = db.execute("SELECT id, kind, answer FROM questions WHERE quiz = ? AND deleted = 0 ORDER BY number", (quiz["id"],))
        key = {str(row["id"]): dict(row) for row in rows if question_ids is None or row["id"] in question_ids}
        if answer_key is not None:
            snapshot = json.loads(answer_key)
            for identifier, question in key.items():
                question["answer"] = snapshot[identifier]
        if selected.keys() - key.keys():
            raise ApiError(400, "Bài làm chứa câu hỏi không thuộc đề này.")
        responses = {identifier: normalize_answer(key[identifier]["kind"], value, partial=True)
                     for identifier, value in selected.items()}
        if mode != "timed" and any(value is None for value in responses.values()):
            raise ApiError(400, "Bài làm có đáp án sai định dạng. Hãy kiểm tra các câu trả lời ngắn.")
        valid = {identifier: value for identifier, value in responses.items() if value is not None}
        points = None
        if question_ids is None:
            points = json.loads(timed_points) if timed_points is not None else self.quiz_part_points(db, quiz)
        result = score_answers(list(key.values()), valid, question_ids is None and quiz["thpt"], points)
        review = result.pop("review")
        for identifier, value in selected.items():
            if key[identifier]["kind"] == SHORT:
                review[identifier]["given"] = value.strip()
        cursor = db.execute("""
            INSERT INTO attempts(player, quiz, correct, total, score, max_score, review, mode)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (token, quiz["id"], result["correct"], result["total"], result["score"], result["max_score"], json.dumps(review), mode))
        result.update(attempt_id=cursor.lastrowid, mode=mode)
        return result

    def finish_timed_run(self, db, quiz, run, answers, expired):
        result = self.save_attempt(db, quiz, run["player"], answers, "timed", answer_key=run["answer_key"], timed_points=run["part_points"])
        if quiz["published"] and self.account_details(db, run["player"]):
            result["first_score_prompt"] = self.first_full_attempt(db, quiz["id"], run["player"])["id"] == result["attempt_id"]
        result["expired"] = expired
        db.execute("UPDATE timed_runs SET result = ?, answers = '{}', answer_key = NULL WHERE player = ? AND quiz = ?",
                   (json.dumps(result), run["player"], run["quiz"]))
        return result

    def finish_expired_runs(self, token):
        now = time.time_ns() // 1_000_000
        condition = "player = ? AND result IS NULL AND deadline <= ?"
        with self.connect() as db:
            if not db.execute(f"SELECT 1 FROM timed_runs WHERE {condition} LIMIT 1", (token, now)).fetchone():
                return
        with self.connect(write=True) as db:
            for run in db.execute(f"SELECT * FROM timed_runs WHERE {condition}", (token, now)).fetchall():
                quiz = db.execute("SELECT * FROM quizzes WHERE id = ?", (run["quiz"],)).fetchone()
                self.finish_timed_run(db, quiz, run, json.loads(run["answers"]), True)

    def timed_run(self, quiz_id, token, payload=None):
        action = "status" if payload is None else payload.get("action")
        if action not in ("status", "start", "save", "submit"):
            raise ApiError(400, "Thao tác thi thử không hợp lệ.")
        with self.connect(write=True) as db:
            quiz = self.quiz(db, quiz_id, token)
            run = db.execute("SELECT * FROM timed_runs WHERE player = ? AND quiz = ?", (token, quiz_id)).fetchone()
            if action in ("save", "submit") and (not run or payload.get("id") != run["id"]):
                raise ApiError(409, "Bài thi thử đã thay đổi. Hãy mở lại đề để tiếp tục.")
            now = time.time_ns() // 1_000_000
            result = json.loads(run["result"]) if run and run["result"] else None
            if run and result is None and now >= run["deadline"]:
                result = self.finish_timed_run(db, quiz, run, json.loads(run["answers"]), True)
            if action == "start" and (not run or result is not None):
                self.require_answers(db, quiz_id, "Cần hoàn tất đáp án trước khi thi thử.")
                points = self.quiz_part_points(db, quiz)
                identifier = secrets.token_urlsafe(12)
                deadline = now + quiz["exam_minutes"] * 60_000
                db.execute("""
                    INSERT INTO timed_runs(player, quiz, id, deadline, part_points) VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT(player, quiz) DO UPDATE SET id = excluded.id, deadline = excluded.deadline,
                        answers = '{}', result = NULL, answer_key = NULL, part_points = excluded.part_points
                """, (token, quiz_id, identifier, deadline, json.dumps(points)))
                return {"id": identifier, "deadline": deadline, "server_now": now, "answers": {}, "part_points": points}
            if not run:
                return {"run": None}
            if result is not None:
                return {"id": run["id"], "result": result}
            answers = json.loads(run["answers"])
            if action in ("save", "submit"):
                changes = payload.get("answers")
                questions = {str(row["id"]) for row in db.execute("SELECT id FROM questions WHERE quiz = ? AND deleted = 0", (quiz_id,))}
                if (not isinstance(changes, dict) or changes.keys() - questions
                        or any(not isinstance(value, str) or len(value) > 64 for value in changes.values())):
                    raise ApiError(400, "Đáp án bài thi thử không hợp lệ.")
                for identifier, value in changes.items():
                    if value.strip():
                        answers[identifier] = value
                    else:
                        answers.pop(identifier, None)
                if action == "submit":
                    return {"id": run["id"], "result": self.finish_timed_run(db, quiz, run, answers, False)}
                db.execute("UPDATE timed_runs SET answers = ? WHERE player = ? AND quiz = ?",
                           (json.dumps(answers), token, quiz_id))
                return {"id": run["id"], "saved": True}
            return {"id": run["id"], "deadline": run["deadline"], "server_now": now, "answers": answers,
                    "part_points": json.loads(run["part_points"] or quiz["part_points"] or "null")}

    def review_attempt(self, attempt_id, token):
        with self.connect() as db:
            row = db.execute("""
                SELECT a.quiz AS id, a.created, a.score, a.max_score, a.review, a.mode, z.title, z.thpt,
                       z.published AND NOT z.deleted AS published
                FROM attempts a JOIN quizzes z ON z.id = a.quiz WHERE a.id = ? AND a.player = ?
            """, (attempt_id, token)).fetchone()
            if row is None:
                raise ApiError(404, "Không tìm thấy bài làm của bạn.")
            if row["review"] is None:
                raise ApiError(404, "Bài làm này chỉ có điểm tổng. Hãy nộp một bài mới để xem chi tiết từng câu.")
            result = dict(row)
            if result["mode"] == "quick":
                result["thpt"] = 0
            result["attempt_id"] = attempt_id
            marks = json.loads(result.pop("review"))
            result["questions"] = []
            for question in self.question_details(db, row["id"], include_deleted=True, review=True):
                mark = marks.get(str(question["id"]))
                if mark is None:
                    continue
                bound_answer = question.pop("explanation_answer")
                if bound_answer is not None and bound_answer != mark["answer"]:
                    question.pop("explanation")
                result["questions"].append({**question, **mark})
        return result

    def attempt_image(self, attempt_id, question_id, token):
        with self.connect() as db:
            row = db.execute("""
                SELECT q.image FROM attempts a JOIN questions q ON q.quiz = a.quiz
                WHERE a.id = ? AND a.player = ? AND a.review IS NOT NULL AND q.id = ?
            """, (attempt_id, token, question_id)).fetchone()
            if row is None or not row["image"]:
                raise ApiError(404, "Không tìm thấy câu hỏi trong bài làm của bạn.")
            return row["image"]


class QuizHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.dispatch("GET")

    def do_POST(self):
        self.dispatch("POST")

    def dispatch(self, method):
        self.new_token = None
        self.new_session = None
        try:
            path = urlparse(self.path).path
            if method == "GET" and path in STATIC:
                target = ROOT / STATIC[path]
                content_type = mimetypes.guess_type(target)[0] or "application/octet-stream"
                if content_type.startswith("text/") or content_type == "application/javascript":
                    content_type += "; charset=utf-8"
                self.respond(200, target.read_bytes(), content_type)
                return
            shared_quiz = re.fullmatch(r"/de/([A-Za-z0-9_-]{1,40})/?", path)
            if method == "GET" and shared_quiz:
                self.shared_quiz_page(shared_quiz[1])
                return
            if not path.startswith("/api/"):
                raise ApiError(404, "Không tìm thấy trang.")
            if method == "POST" and self.headers.get("Sec-Fetch-Site") == "cross-site":
                raise ApiError(403, "Yêu cầu đến từ một trang khác.")
            jar = SimpleCookie(self.headers.get("Cookie", ""))
            session = jar["onde_session"].value if "onde_session" in jar else None
            account_owner = self.server.store.session_owner(session)
            token = account_owner
            if token is None:
                token, created = self.server.store.profile(jar["onde_profile"].value if "onde_profile" in jar else None)
                if created:
                    self.new_token = token
            result = self.api(method, path, token, session, account_owner is not None)
            if result is not None:
                self.respond_json(200, result)
        except (ApiError, ImageQuizError) as error:
            self.respond_json(error.status, {"error": str(error)})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as error:
            self.log_error("%s", type(error).__name__)
            self.respond_json(500, {"error": "Có lỗi khi xử lý. Vui lòng thử lại."})

    def shared_quiz_page(self, quiz_id):
        page = (ROOT / "index.html").read_text(encoding="utf-8")
        title = self.server.store.public_quiz_title(quiz_id)
        if title is None:
            self.respond(404, page.encode("utf-8"), "text/html; charset=utf-8")
            return
        full_title = escape(f"{title} · Mindclock")
        metadata = (
            f"<title>{full_title}</title>\n"
            f'  <meta property="og:title" content="{full_title}">\n'
            '  <meta property="og:description" content="Mở bộ đề và làm bài trực tiếp trên Mindclock.">\n'
            '  <meta property="og:type" content="website">'
        )
        if self.server.public_url:
            url = escape(f"{self.server.public_url}/de/{quiz_id}")
            metadata += f'\n  <meta property="og:url" content="{url}">'
        page = page.replace("<title>Mindclock</title>", metadata, 1)
        self.respond(200, page.encode("utf-8"), "text/html; charset=utf-8")

    def api(self, method, path, token, session=None, signed_in=False):
        store = self.server.store
        if method == "GET" and path == "/api/workspace":
            return {**store.summary(token), "sample": bool(self.server.sample), "classification_choices": CLASSIFICATION_CHOICES,
                    "image_quiz_available": self.server.image_quiz is not None, "study_chat_available": self.server.image_quiz is not None,
                    "answer_image_available": image_ocr_available(), "public_url": self.server.public_url}
        avatar = re.fullmatch(rf"/api/avatars/({USERNAME})", path)
        if avatar and method == "GET":
            self.respond(200, store.avatar(avatar[1]), "image/jpeg")
            return None
        if avatar and method == "POST":
            if not signed_in:
                raise ApiError(401, "Đăng nhập để đổi ảnh đại diện.")
            store.save_avatar(token, avatar[1], self.body(MAX_AVATAR))
            return {"ok": True}
        if method == "POST" and path == "/api/quick-runs":
            data = self.json_body()
            return store.start_quick_run(token, data.get("quiz_id"), data.get("count"))
        quick = re.fullmatch(r"/api/quick-runs/([A-Za-z0-9_-]{16})", path)
        if quick and method in {"GET", "POST"}:
            return store.quick_run(token, quick[1], self.json_body() if method == "POST" else None)
        if method == "POST" and path in {"/api/account/register", "/api/account/login", "/api/account/logout"}:
            if path.endswith("/logout"):
                store.logout(session)
                self.new_session = ""
            elif signed_in:
                raise ApiError(409, "Bạn đang đăng nhập. Hãy đăng xuất để chuyển tài khoản.")
            elif path.endswith("/register"):
                self.new_session = store.register(token, self.json_body())
                self.new_token = ""
            else:
                self.new_session = store.login(self.json_body())
            return {"ok": True}
        if method == "GET" and path == "/api/people":
            query = parse_qs(urlparse(self.path).query).get("q", [""])[0]
            return {"people": store.find_people(query)}
        if method == "GET" and path == "/api/friends":
            if not signed_in:
                raise ApiError(401, "Đăng nhập để xem danh sách theo dõi và bạn bè.")
            return store.friends(token)
        follow = re.fullmatch(rf"/api/people/({USERNAME})/follow", path, flags=re.ASCII | re.IGNORECASE)
        if method == "POST" and follow:
            if not signed_in:
                raise ApiError(401, "Đăng nhập để theo dõi.")
            status = store.set_follow(token, follow[1].lower(), self.json_body().get("following"))
            return {"relationship": status}
        person = re.fullmatch(rf"/api/people/({USERNAME})", path, flags=re.ASCII | re.IGNORECASE)
        if method == "GET" and person:
            return store.public_profile(person[1].lower(), token if signed_in else None)
        attempt = re.fullmatch(r"/api/attempts/([0-9]{1,18})(?:/image/([0-9]{1,18}))?", path)
        if method == "GET" and attempt:
            if attempt[2]:
                self.respond(200, store.attempt_image(int(attempt[1]), int(attempt[2]), token), "image/png")
                return None
            return store.review_attempt(int(attempt[1]), token)
        study_chat = re.fullmatch(r"/api/attempts/([0-9]{1,18})/study-chat", path)
        if study_chat and method == "POST":
            if self.server.image_quiz is None:
                raise ApiError(503, "Gia sư AI đang chờ cấu hình DeepSeek.")
            payload = self.json_body(128 * 1024)
            message = payload.get("message")
            if not isinstance(message, str) or not 1 <= len(message.strip()) <= 1000:
                raise ApiError(400, "Hãy nhập câu hỏi từ 1 đến 1.000 ký tự.")
            attempt_id = int(study_chat[1])
            review = store.review_attempt(attempt_id, token)
            question_id = payload.get("question_id")
            question = next((item for item in review["questions"] if type(question_id) is int and item["id"] == question_id), None)
            if question is None:
                raise ApiError(404, "Không tìm thấy câu hỏi trong bài làm của bạn.")
            history = payload.get("history")
            turns = []
            if isinstance(history, list):
                for turn in history[-6:]:
                    if isinstance(turn, dict) and isinstance(turn.get("question"), str) and isinstance(turn.get("reply"), str):
                        turns.append({"question": turn["question"][:1000], "reply": turn["reply"][:4000]})
            image = None if question.get("content") else store.attempt_image(attempt_id, question_id, token)
            context = {name: question.get(name) for name in ("number", "kind", "content", "answer", "given")}
            return {"reply": self.server.image_quiz.explain_attempt_question(context, image, message.strip(), turns)}
        if method == "POST" and path == "/api/image-quiz":
            if self.server.image_quiz is None:
                raise ApiError(503, "Tạo đề từ ảnh chưa bật. Cần cấu hình khóa DeepSeek trên máy chủ.")
            group = self.server.image_quiz.generate(self.json_body(MAX_IMAGE_BODY))
            quiz_id, = store.save_import(token, "Ảnh bài giảng hoặc vở ghi", [group])
            return {"id": quiz_id, "total": len(group["questions"])}
        if method == "POST" and path in {"/api/import", "/api/sample"}:
            if path.endswith("/sample"):
                sample = self.server.sample
                if sample is None:
                    raise ApiError(404, "Chưa có PDF mẫu trên máy chủ.")
                data, filename = sample.read_bytes(), "Thi thử THPT Toán 12 – Lê Thánh Tông.pdf"
            else:
                data = self.body(MAX_UPLOAD)
                filename = unquote(self.headers.get("X-Filename", "Tai-lieu.pdf")).replace("\\", "/").split("/")[-1][:180]
            groups, report = parse_pdf(data, import_pdf)
            if not groups:
                self.respond_json(422, {"error": "Chưa trích được câu hỏi.", "filename": filename, "report": report})
                return None
            ids = store.save_import(token, filename, groups)
            return {
                "filename": filename,
                "imported": [{"id": quiz_id, "code": group["code"], "total": len(group["questions"]),
                              "counts": dict(Counter(question["kind"] for question in group["questions"])),
                              "skipped": group["skipped"]} for quiz_id, group in zip(ids, groups)],
                "excluded": len(report["excluded_versions"]),
                "report": report,
            }
        reactions = re.fullmatch(r"/api/quizzes/([\w-]+)/reactions", path)
        if reactions:
            if method == "GET":
                return store.quiz_reactions(reactions[1], token)
            if method == "POST":
                if not signed_in:
                    raise ApiError(401, "Đăng nhập để thả cảm xúc.")
                return store.quiz_reactions(reactions[1], token, self.json_body())
        comments = re.fullmatch(r"/api/quizzes/([\w-]+)/comments(?:/(remove|like|reaction))?", path)
        if comments:
            if method == "GET" and not comments[2]:
                params = parse_qs(urlparse(self.path).query)
                return store.quiz_comments(comments[1], token, params.get("before", [""])[0], params.get("parent", [None])[0])
            if method == "POST":
                if not signed_in:
                    raise ApiError(401, "Đăng nhập để bình luận.")
                data = self.json_body()
                if comments[2] == "remove":
                    return store.remove_quiz_comment(comments[1], token, data.get("id"), data.get("parent"))
                if comments[2] == "like":
                    return store.like_quiz_comment(comments[1], token, data.get("id"), data.get("liked"), data.get("parent"))
                if comments[2] == "reaction":
                    if "reaction" not in data:
                        raise ApiError(400, "Cảm xúc không hợp lệ.")
                    return store.react_to_comment(comments[1], token, data.get("id"), data["reaction"], data.get("parent"))
                return store.add_quiz_comment(comments[1], token, data.get("body"), data.get("parent"))
            raise ApiError(404, "Không tìm thấy thao tác bình luận.")
        first_scores = re.fullmatch(r"/api/quizzes/([\w-]+)/first-scores(/mine)?", path)
        if first_scores:
            quiz_id, mine = first_scores.groups()
            if mine and method in ("GET", "POST"):
                if not signed_in:
                    raise ApiError(401, "Đăng nhập để chọn cách hiển thị điểm của bạn.")
                if method == "POST":
                    return store.first_score_settings(quiz_id, token, self.json_body().get("visibility"), save=True)
                return store.first_score_settings(quiz_id, token)
            if not mine and method == "GET":
                before = parse_qs(urlparse(self.path).query).get("before", [""])[0]
                return store.list_first_scores(quiz_id, before)
            raise ApiError(404, "Không tìm thấy thao tác điểm lần đầu.")
        match = re.fullmatch(r"/api/quizzes/([\w-]+)/(edit|play|rename|classification|part-points|publish|unpublish|delete|remove-question|profile-visibility|grade|image|confirm|answer-key|answer-key-image|confirm-key|answer-table|explanation|save|exam-minutes|timed)(?:/([0-9]{1,18}))?", path)
        if not match:
            raise ApiError(404, "Không tìm thấy trang.")
        quiz_id, action, question_id = match.groups()
        if method == "GET" and action == "image" and question_id:
            self.respond(200, store.image(quiz_id, int(question_id), token), "image/png")
            return None
        if method == "GET" and action in {"edit", "play"} and not question_id:
            return store.detail(quiz_id, token, edit=action == "edit")
        if method == "GET" and action == "timed" and not question_id:
            return store.timed_run(quiz_id, token)
        if method == "POST" and (action == "confirm") == bool(question_id):
            if action == "confirm":
                data = self.json_body()
                store.confirm(quiz_id, int(question_id), token, data.get("answer"), data.get("confirmed"))
            elif action == "answer-key":
                return store.preview_answer_key(quiz_id, token, self.body(MAX_UPLOAD))
            elif action == "answer-key-image":
                return store.preview_answer_key(quiz_id, token, self.body(MAX_IMAGE_BYTES), from_image=True)
            elif action == "confirm-key":
                data = self.json_body()
                return store.confirm_answer_key(quiz_id, token, data.get("answers"), data.get("confirmed"))
            elif action == "answer-table":
                return store.save_answer_table(quiz_id, token, self.json_body().get("answers"))
            elif action == "explanation":
                data = self.json_body()
                return store.save_explanation(quiz_id, token, data.get("question_id"), data.get("explanation"))
            elif action == "delete":
                store.delete_quiz(quiz_id, token)
            elif action == "remove-question":
                store.remove_question(quiz_id, token, self.json_body().get("question_id"))
            elif action in {"publish", "unpublish"}:
                if not signed_in:
                    raise ApiError(401, "Đăng nhập để thay đổi hiển thị đề trên Cộng đồng.")
                store.set_community_visibility(quiz_id, token, action == "publish")
            elif action == "profile-visibility":
                store.set_profile_visibility(quiz_id, token, self.json_body().get("visible"))
            elif action == "rename":
                store.rename(quiz_id, token, self.json_body().get("title"))
            elif action == "classification":
                store.set_classification(quiz_id, token, self.json_body())
            elif action == "part-points":
                store.set_part_points(quiz_id, token, self.json_body().get("part_points"))
            elif action == "save":
                store.set_saved(quiz_id, token, self.json_body().get("saved"))
            elif action == "exam-minutes":
                store.set_exam_minutes(quiz_id, token, self.json_body().get("minutes"))
            elif action == "timed":
                return store.timed_run(quiz_id, token, self.json_body())
            elif action == "grade":
                data = self.json_body()
                return store.grade(quiz_id, token, data.get("answers"), data.get("first_score_visibility") if signed_in else None,
                                   offer_first_score=signed_in)
            else:
                raise ApiError(404, "Không tìm thấy thao tác.")
            return {"ok": True}
        raise ApiError(404, "Không tìm thấy thao tác.")

    def json_body(self, limit=64 * 1024):
        try:
            body = json.loads(self.body(limit))
        except (ValueError, UnicodeError) as error:
            if isinstance(error, ApiError):
                raise
            raise ApiError(400, "Dữ liệu gửi lên không hợp lệ.") from error
        if not isinstance(body, dict):
            raise ApiError(400, "Dữ liệu gửi lên không hợp lệ.")
        return body

    def body(self, limit):
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError as error:
            raise ApiError(400, "Dung lượng tệp không hợp lệ.") from error
        if not 0 <= size <= limit:
            raise ApiError(413, "Tệp hoặc dữ liệu gửi lên vượt quá giới hạn.")
        return self.rfile.read(size)

    def respond_json(self, status, payload):
        self.respond(status, json.dumps(payload, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def respond(self, status, body, content_type):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' blob:; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; frame-ancestors 'none'; base-uri 'none'")
        security = "; Secure" if getattr(self.server, "secure_cookie", False) else ""
        for name, value, lifetime in (("onde_profile", self.new_token, 31536000), ("onde_session", self.new_session, SESSION_LIFETIME)):
            if value is not None:
                self.send_header("Set-Cookie", f"{name}={value}; HttpOnly; SameSite=Strict; Path=/; Max-Age={lifetime if value else 0}{security}")
        self.end_headers()
        self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", default=8765, type=int)
    parser.add_argument("--data", type=Path, default=ROOT / ".data" / "onde.sqlite3")
    parser.add_argument("--sample", type=Path)
    parser.add_argument("--public-url", default=os.environ.get("ONDE_PUBLIC_URL", ""), help="Địa chỉ HTTPS dùng để chia sẻ đề.")
    parser.add_argument("--secure-cookie", action="store_true", help="Dùng khi website được mở qua HTTPS.")
    args = parser.parse_args()
    if args.sample and not args.sample.is_file():
        parser.error("Không tìm thấy PDF mẫu.")
    public_url = args.public_url.strip().rstrip("/")
    if public_url:
        parsed = urlparse(public_url)
        if not (parsed.scheme == "https" and parsed.hostname and not any((
                parsed.username, parsed.password, parsed.path, parsed.query, parsed.fragment))):
            parser.error("--public-url cần là địa chỉ HTTPS gốc, ví dụ https://onde.example.com.")
    with ThreadingHTTPServer((args.host, args.port), QuizHandler) as server:
        server.store = QuizStore(args.data)
        server.sample = args.sample
        server.secure_cookie = args.secure_cookie
        server.public_url = public_url
        api_key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
        server.image_quiz = ImageQuizGenerator(api_key) if api_key else None
        print(f"Mindclock đang chạy tại http://{args.host}:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
