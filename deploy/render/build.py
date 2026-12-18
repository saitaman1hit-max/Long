import json
import subprocess
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


DEPLOY = Path(__file__).resolve().parents[1]
ROOT = DEPLOY.parent
FIREBASE = DEPLOY / "firebase"
OUTPUT = ROOT / "output" / "render" / "mindclock-render.zip"


def blueprint():
    hosting = json.loads((FIREBASE / "firebase.json").read_text(encoding="utf-8"))["hosting"]
    headers = [header for rule in hosting["headers"] for header in rule["headers"]]
    lines = [
        "services:",
        "  - type: web",
        "    name: mindclock",
        "    runtime: static",
        "    buildCommand: 'true'",
        "    staticPublishPath: ./public",
        "    headers:",
    ]
    for header in headers:
        lines.extend([
            '      - path: "/*"',
            f'        name: {json.dumps(header["key"])}',
            f'        value: {json.dumps(header["value"])}',
        ])
    lines.append("    routes:")
    for rewrite in hosting["rewrites"]:
        lines.extend([
            "      - type: rewrite",
            f'        source: {json.dumps(rewrite["source"].replace("/**", "/*"))}',
            f'        destination: {json.dumps(rewrite["destination"])}',
        ])
    return "\n".join(lines) + "\n"


def main():
    subprocess.run([sys.executable, str(FIREBASE / "build.py"), *sys.argv[1:]], check=True)
    public = FIREBASE / "public"
    if "useEmulator = false" not in (public / "firebase-config.js").read_text(encoding="utf-8"):
        raise SystemExit("A Render deployment must use the production Firebase configuration.")
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(OUTPUT, "w", compression=ZIP_DEFLATED) as archive:
        archive.writestr("render.yaml", blueprint())
        for file in sorted(public.rglob("*")):
            if file.is_file():
                archive.write(file, Path("public") / file.relative_to(public))
    print(OUTPUT)


if __name__ == "__main__":
    main()
