"""Check visual-asset manifest IDs, paths and approval flags (Python 3.10+)."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def require(condition, message):
    if not condition:
        raise ValueError(message)

def check_path(value, label, prefix=None):
    require(isinstance(value, str) and bool(value), f"Invalid path: {label}")
    path = Path(value)
    require(not path.is_absolute() and ".." not in path.parts and "\\" not in value, f"Unsafe path: {label}")
    if prefix:
        require(value.startswith(prefix), f"Incorrect category folder: {label}")
    resolved = (ROOT / path).resolve()
    require(resolved.is_relative_to(ROOT) and resolved.is_file(), f"Missing asset: {label}: {value}")

def validate():
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    index = json.loads((ROOT.parent / "question-bank" / "index.json").read_text(encoding="utf-8"))
    require(manifest["schemaVersion"] == 1, "Unsupported manifest version")
    categories = manifest["categories"]
    require(set(categories) == {row["id"] for row in index["sets"]}, "Category IDs do not match question bank")
    count = 0
    for category_id, entry in categories.items():
        require((ROOT / "categories" / category_id).is_dir(), f"Missing category folder: {category_id}")
        require(entry["status"] in {"pending", "approved"}, f"Invalid status: {category_id}")
        for kind in ("card", "emblem"):
            value = entry[kind]
            if value is not None:
                require(entry["status"] == "approved", f"Unapproved asset: {category_id}/{kind}")
                check_path(value, f"{category_id}/{kind}", f"categories/{category_id}/")
                require(Path(value).suffix.lower() in {".png", ".webp", ".svg"}, f"Unsupported image: {value}")
                count += 1
        if entry["status"] == "approved":
            require(any(entry[k] is not None for k in ("card", "emblem")), f"Approved category has no asset: {category_id}")
    for kind, value in manifest["brand"].items():
        if value is not None:
            check_path(value, f"brand/{kind}", "brand/")
    for value in manifest["references"]:
        check_path(value, "reference", "references/")
    print(f"{len(categories)} categories; {count} approved image paths; manifest valid")

if __name__ == "__main__":
    validate()
