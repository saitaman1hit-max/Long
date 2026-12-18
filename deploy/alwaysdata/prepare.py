import argparse
import sqlite3
import tarfile
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / ".data" / "alwaysdata"
APPLICATION_FILES = (
    "server.py", "pdf_import.py", "answer_image.py", "image_quiz.py", "grading.py",
    "index.html", "app.js", "styles.css", "theme.css", "requirements.txt",
)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--database", type=Path, help="Create a separate SQLite snapshot for the initial migration.")
    args = parser.parse_args()
    OUTPUT.mkdir(parents=True, exist_ok=True)

    with TemporaryDirectory(dir=OUTPUT) as staging:
        staging_path = Path(staging)
        archive_path = staging_path / "onde-app.tar.gz"
        with tarfile.open(archive_path, "w:gz") as archive:
            for filename in APPLICATION_FILES:
                archive.add(ROOT / filename, arcname=filename)
            archive.add(ROOT / "deploy/alwaysdata/start.sh", arcname="start.sh")
            archive.add(ROOT / ".data/public-demo/de-mau-on-de.pdf", arcname="de-mau-on-de.pdf")

        if args.database:
            snapshot_path = staging_path / "onde-import.sqlite3"
            source_uri = args.database.resolve().as_uri() + "?mode=ro"
            with closing(sqlite3.connect(source_uri, uri=True)) as source, closing(sqlite3.connect(snapshot_path)) as snapshot:
                source.backup(snapshot)
                if snapshot.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
                    raise SystemExit("SQLite snapshot failed its integrity check.")
            print(snapshot_path.replace(OUTPUT / snapshot_path.name))

        print(archive_path.replace(OUTPUT / archive_path.name))


if __name__ == "__main__":
    main()
