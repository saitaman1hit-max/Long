import argparse
import hashlib
import json
import os
import re
import shutil
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PUBLIC = HERE / "public"
PROJECT = "onde-hoc-tap"
SETUP = ROOT / ".data" / "firebase-setup"
DEFAULT_PDFJS = Path(os.environ.get("USERPROFILE", "")) / ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/pdfjs-dist"


def ai_hosting_config(value):
    gateway = urlsplit(value.strip())
    if (gateway.scheme != "https" or not gateway.hostname or gateway.username or gateway.password
            or gateway.query or gateway.fragment or gateway.path not in ("", "/", "/api/ai")):
        raise SystemExit("--ai-gateway must be the HTTPS address of the Worker or its /api/ai endpoint.")
    origin = urlunsplit((gateway.scheme, gateway.netloc, "", "", ""))
    if not re.fullmatch(r"https://[a-zA-Z0-9.-]+(?::[0-9]+)?", origin):
        raise SystemExit("The AI Worker origin is invalid.")
    config = json.loads((HERE / "firebase.json").read_text(encoding="utf-8"))
    for rule in config["hosting"]["headers"]:
        for header in rule["headers"]:
            if header["key"] == "Content-Security-Policy":
                header["value"] = header["value"].replace("connect-src ", f"connect-src {origin} ", 1)
    target = HERE / "firebase.ai.generated.json"
    target.write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")
    return origin + "/api/ai"


def pdf_assets(pdfjs):
    if not (pdfjs / "legacy/build/pdf.min.mjs").is_file():
        raise SystemExit("Pass --pdfjs pointing to a pdfjs-dist 5.6.205 installation.")
    if json.loads((pdfjs / "package.json").read_text(encoding="utf-8"))["version"] != "5.6.205":
        raise SystemExit("Use pdfjs-dist 5.6.205 for the verified renderer.")
    prefix = Path("vendor/pdf")
    assets = {
        prefix / "pdf.mjs": pdfjs / "legacy/build/pdf.min.mjs",
        prefix / "pdf.worker.mjs": pdfjs / "legacy/build/pdf.worker.min.mjs",
        prefix / "LICENSE": pdfjs / "LICENSE",
    }
    for folder in ("cmaps", "standard_fonts", "wasm", "iccs"):
        for item in (pdfjs / folder).iterdir():
            if item.is_file():
                assets[prefix / folder / item.name] = item
    return assets


def ocr_assets():
    source = SETUP / "ocr"
    package = source / "package"
    prefix = Path("vendor/ocr")
    return {
        prefix / "tesseract.min.js": package / "dist/tesseract.min.js",
        prefix / "worker.min.js": package / "dist/worker.min.js",
        prefix / "tesseract-core-lstm.wasm.js": package / "tesseract-core-lstm.wasm.js",
        prefix / "tesseract-core-lstm.wasm": package / "tesseract-core-lstm.wasm",
        prefix / "lang/eng.traineddata.gz": source / "eng.traineddata.gz",
        prefix / "lang/vie.traineddata.gz": source / "vie.traineddata.gz",
        prefix / "LICENSE-tesseract.js": package / "LICENSE.md",
        prefix / "LICENSE-core": package / "LICENSE",
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--emulator", action="store_true")
    parser.add_argument("--pdfjs", type=Path, default=DEFAULT_PDFJS)
    parser.add_argument("--ai-gateway", default=os.environ.get("MINDCLOCK_AI_GATEWAY", ""))
    args = parser.parse_args()
    if args.emulator:
        config = {"projectId": "demo-onde", "apiKey": "fake-api-key", "appId": "1:1:web:emulator"}
    else:
        config = json.loads((SETUP / "web-app.json").read_text(encoding="utf-8-sig"))
        if config["projectId"] != PROJECT:
            raise SystemExit("Unexpected Firebase project.")
    PUBLIC.mkdir(exist_ok=True)
    files = {Path(name): ROOT / name for name in ("app.js", "styles.css", "theme.css")}
    streak_assets = sorted(path.relative_to(ROOT) for path in (ROOT / "assets" / "streak").glob("flame-*.svg"))
    branding = (Path("assets/onde-logo.png"), Path("favicon.ico"), *streak_assets)
    files.update({name: ROOT / name for name in branding})
    files.update({Path(name): HERE / name for name in ("firebase-app.js", "firebase-api.js", "regrading.js", "study-target.js", "study-streak.js", "study-warmup.js", "practice-bank.js", "exercise-types.js", "pdf-import.js", "image-draft.js", "local-ocr.js", "ai-quality.js", "learning-profile.js", "learning-model.js", "curriculum.js")})
    files.update(pdf_assets(args.pdfjs))
    files.update(ocr_assets())
    allowed = files.keys() | {Path("index.html"), Path("firebase-config.js")}
    allowed_folders = {parent for name in allowed for parent in name.parents}
    for name in ("landing.js", "landing.css"):
        obsolete = PUBLIC / name
        if obsolete.is_file():
            obsolete.unlink()
    for entry in PUBLIC.rglob("*"):
        relative = entry.relative_to(PUBLIC)
        if entry.is_symlink() or (relative not in (allowed_folders if entry.is_dir() else allowed)):
            raise SystemExit(f"Unexpected item in the Firebase Hosting directory: {relative}")
    html = (ROOT / "index.html").read_text(encoding="utf-8").replace(
        '<script defer src="/app.js"></script>', '<script type="module" src="/firebase-app.js"></script>'
    )
    settings = "export const firebaseConfig = " + json.dumps(config) + ";\n"
    settings += "export const useEmulator = " + str(args.emulator).lower() + ";\n"
    ai_config = SETUP / "image-ai.json"
    ai_settings = json.loads(ai_config.read_text(encoding="utf-8")) if not args.emulator and ai_config.is_file() else {}
    gateway = args.ai_gateway or ai_settings.get("gateway")
    ai = {}
    if gateway:
        ai["gateway"] = ai_hosting_config(gateway)
        print("The AI Worker requires Firebase deploy with --config firebase.ai.generated.json.")
    settings += "export const imageAI = " + json.dumps(ai or None) + ";\n"

    web_files = {name.name: source.read_text(encoding="utf-8") for name, source in files.items()
                 if len(name.parts) == 1 and name not in branding}
    web_files.update({"index.html": html, "firebase-config.js": settings})
    branding_bytes = b"".join(files[name].read_bytes() for name in branding)
    release = hashlib.sha256(json.dumps(web_files, sort_keys=True).encode("utf-8") + branding_bytes).hexdigest()[:16]
    names = "|".join(re.escape(name) for name in (*web_files, *(path.as_posix() for path in branding)) if name != "index.html")
    asset_path = re.compile(rf"(?P<quote>['\"])(?P<asset>(?:\./|/)(?:{names}))(?P=quote)")
    for name, source in web_files.items():
        versioned = asset_path.sub(rf"\g<quote>\g<asset>?v={release}\g<quote>", source)
        (PUBLIC / name).write_text(versioned, encoding="utf-8")
    for name, source in files.items():
        if len(name.parts) > 1 or name in branding:
            target = PUBLIC / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
    print(f"Firebase web version: {release}")


if __name__ == "__main__":
    main()
