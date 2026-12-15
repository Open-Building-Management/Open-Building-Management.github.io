#!/usr/bin/env python3
"""Update the CodeMirror bundle URL in the Jekyll importmap include."""

import argparse
import re
from pathlib import Path


def update_importmap(bundle_name: str, importmap: Path) -> None:
    """Point the importmap's CodeMirror entry at the selected bundle."""
    if not re.fullmatch(r"[a-zA-Z0-9._-]+", bundle_name):
        raise ValueError(f"Invalid bundle name: {bundle_name!r}")

    source = importmap.read_text(encoding="utf-8")
    pattern = re.compile(
        r"(?P<quote>['\"])/vendor/codemirror/[^'\"\n]+\.js(?P=quote)"
    )
    matches = list(pattern.finditer(source))

    if len(matches) != 1:
        raise ValueError(
            f"Expected exactly one CodeMirror bundle path in {importmap}; "
            f"found {len(matches)}."
        )

    match = matches[0]
    quote = match.group("quote")
    replacement = f"{quote}/vendor/codemirror/{bundle_name}.js{quote}"
    updated = source[: match.start()] + replacement + source[match.end() :]
    importmap.write_text(updated, encoding="utf-8")
    print(f"Updated CodeMirror bundle URL in {importmap}")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Update the CodeMirror bundle URL in the Jekyll importmap."
    )
    parser.add_argument("bundle_name", help="Bundle name, without the .js suffix")
    parser.add_argument(
        "--importmap",
        type=Path,
        default=Path("_includes/importmap.html"),
        help="Jekyll importmap include",
    )
    args = parser.parse_args()

    try:
        update_importmap(args.bundle_name, args.importmap)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
