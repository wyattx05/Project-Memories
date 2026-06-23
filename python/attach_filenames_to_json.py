#!/usr/bin/env python3
"""
Attach filenames to Snapchat memories JSON records.

Maps each record in memories_history.json to its main media file in the
same folder. Overlay PNGs are skipped. JSON records are never removed.
Blank export fields (Download Link, Media Download Url) are removed.

Usage:
    python attach_filenames_to_json.py
    python attach_filenames_to_json.py /path/to/memories_folder
    python attach_filenames_to_json.py /path/to/memories_history.json
"""

import argparse
from collections import defaultdict, deque
import json
import re
from pathlib import Path


DEFAULT_MEMORIES_DIR = Path(__file__).parent / "memories_folder"
MEDIA_EXTENSIONS = {".jpg", ".jpeg", ".png", ".mp4", ".mov", ".avi", ".webm"}
VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi", ".webm"}
REMOVED_FIELDS = ("Download Link", "Media Download Url", "Is Overlay", "FilenameMatched")


def parse_media_filename(filename: str):
    """Return (base_id, kind, ext) where kind is 'main' or 'overlay'."""
    parts = filename.rsplit(".", 1)
    if len(parts) != 2:
        return None

    stem, ext = parts
    ext = ext.lower()

    for suffix in ("-main", "_main"):
        if stem.endswith(suffix):
            return stem[: -len(suffix)], "main", ext

    for suffix in ("-overlay", "_overlay"):
        if stem.endswith(suffix):
            return stem[: -len(suffix)], "overlay", ext

    overlay_match = re.match(r"^(.*?)(?:[_-]overlay(?:[_-]\d+)?)$", stem)
    if overlay_match:
        return overlay_match.group(1), "overlay", ext

    return stem, "main", ext


def resolve_paths(path: Path) -> tuple[Path, Path]:
    """Return (memories_dir, json_path) from a folder or JSON file path."""
    if path.is_file():
        if path.name != "memories_history.json":
            raise ValueError(f"Expected memories_history.json, got: {path.name}")
        return path.parent, path

    json_path = path / "memories_history.json"
    if not json_path.exists():
        raise FileNotFoundError(f"Not found: {json_path}")
    return path, json_path


def get_main_filenames(memories_dir: Path) -> list[str]:
    """Collect main media filenames, oldest-first (reversed to match JSON order)."""
    main_files = []

    for entry in sorted(memories_dir.iterdir()):
        if not entry.is_file() or entry.suffix.lower() not in MEDIA_EXTENSIONS:
            continue

        parsed = parse_media_filename(entry.name)
        if not parsed or parsed[1] != "main":
            continue

        main_files.append(entry.name)

    main_files.reverse()
    return main_files


def media_type_for_filename(filename: str) -> str:
    """Return the JSON media type expected for a main media filename."""
    suffix = Path(filename).suffix.lower()
    return "Video" if suffix in VIDEO_EXTENSIONS else "Image"


def get_main_filenames_by_date_and_type(memories_dir: Path) -> dict[tuple[str, str], deque[str]]:
    """Group main media filenames by date and media type to avoid cross-date drift."""
    grouped = defaultdict(deque)

    for filename in get_main_filenames(memories_dir):
        date = filename[:10]
        media_type = media_type_for_filename(filename)
        grouped[(date, media_type)].append(filename)

    return grouped


def load_records(data):
    """Return (records, container_type) for supported JSON shapes."""
    if isinstance(data, dict) and isinstance(data.get("Saved Media"), list):
        return data["Saved Media"], "dict_saved_media"
    if isinstance(data, list):
        return data, "list"
    if isinstance(data, dict):
        return [data], "single"
    raise ValueError("Unsupported JSON structure")


def attach_filenames(memories_dir: Path, json_path: Path) -> tuple[int, int]:
    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    records, _ = load_records(data)
    main_files_by_key = get_main_filenames_by_date_and_type(memories_dir)

    matched = 0
    for record in records:
        if not isinstance(record, dict):
            continue

        date = record.get("Date", "")[:10]
        media_type = record.get("Media Type", "")
        matching_files = main_files_by_key[(date, media_type)]
        filename = matching_files.popleft() if matching_files else ""

        record["Filename"] = filename
        if filename:
            matched += 1

        for field in REMOVED_FIELDS:
            record.pop(field, None)

    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    return matched, len(records)


def main():
    parser = argparse.ArgumentParser(
        description="Attach main media filenames to Snapchat memories JSON records."
    )
    parser.add_argument(
        "memories_path",
        nargs="?",
        default=str(DEFAULT_MEMORIES_DIR),
        help="Path to memories folder or memories_history.json (default: memories_folder)",
    )
    args = parser.parse_args()

    memories_dir, json_path = resolve_paths(Path(args.memories_path))
    matched, total = attach_filenames(memories_dir, json_path)
    unmatched = total - matched

    print(f"Attached {matched:,} filenames to {total:,} records ({unmatched:,} unmatched)")

    main_files = get_main_filenames(memories_dir)
    if len(main_files) != total:
        print(
            f"Warning: found {len(main_files):,} main media files "
            f"but {total:,} JSON records"
        )


if __name__ == "__main__":
    main()
