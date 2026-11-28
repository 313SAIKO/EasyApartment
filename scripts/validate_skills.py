"""Validate local skill discovery, source pins, links and integrity without network."""

import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def contained_file(relative):
    path = (ROOT / relative).resolve()
    if not path.is_relative_to(ROOT) or not path.is_file():
        raise ValueError(f"Missing file or path outside repository: {relative}")
    return path


def validate():
    lock = json.loads(contained_file("skills-lock.json").read_text(encoding="utf-8"))
    if lock.get("version") != 1 or not lock.get("skills"):
        raise ValueError("Unsupported or empty skill lock")
    discovered = {p.parent.name for p in (ROOT / ".agents/skills").glob("*/SKILL.md")}
    names = [item["name"] for item in lock["skills"]]
    if len(names) != len(set(names)) or set(names) != discovered:
        raise ValueError("Duplicate names or skill discovery/lock mismatch")
    guide = contained_file("docs/agent-skills.md").read_text(encoding="utf-8")
    for item in lock["skills"]:
        name = item["name"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name) or len(name) > 64:
            raise ValueError(f"Invalid skill name: {name}")
        expected = f".agents/skills/{name}/SKILL.md"
        if item["local_path"] != expected:
            raise ValueError(f"Unexpected local path: {name}")
        path = contained_file(expected)
        raw = path.read_bytes()
        if hashlib.sha256(raw).hexdigest() != item["local_sha256"]:
            raise ValueError(f"Local hash changed; review and update lock: {name}")
        content = raw.decode("utf-8").replace("\r\n", "\n")
        # Accept plain descriptions and JSON-compatible quoted YAML scalars only.
        match = re.match(r"\A---\nname: ([a-z0-9-]+)\ndescription: ([^\n]+)\n---\n", content)
        if not match or match[1] != name:
            raise ValueError(f"Invalid frontmatter: {name}")
        description = match[2]
        if description.startswith('"'):
            description = json.loads(description)
            if not isinstance(description, str):
                raise ValueError(f"Description must be a string: {name}")
        elif any(c in description for c in "<>:{}[]#\""):
            raise ValueError(f"Description must be a plain or JSON-quoted YAML scalar: {name}")
        if not description.strip() or len(description) > 1024 or "\n" in description:
            raise ValueError(f"Invalid description: {name}")
        if "TODO" in content or len(content.splitlines()) > 500:
            raise ValueError(f"Unfinished or oversized skill: {name}")
        source = item["source"]
        if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", source["repo"]):
            raise ValueError(f"Invalid source repository: {name}")
        if not re.fullmatch(r"[a-f0-9]{40}", source["commit"]):
            raise ValueError(f"Source is not commit-pinned: {name}")
        source_path = source["path"]
        if source_path.startswith("/") or ".." in Path(source_path).parts or not source_path.endswith("SKILL.md"):
            raise ValueError(f"Invalid source path: {name}")
        url = f"https://github.com/{source['repo']}/blob/{source['commit']}/{source_path}"
        if source["url"] != url or not re.fullmatch(r"[a-f0-9]{64}", source["sha256"]):
            raise ValueError(f"Invalid source provenance: {name}")
        if f"../{expected}" not in guide:
            raise ValueError(f"Skill missing from routing guide: {name}")
        bundle = item.get("bundle_sha256")
        if bundle is not None:
            if not isinstance(bundle, dict) or not bundle:
                raise ValueError(f"Empty or invalid bundle manifest: {name}")
            base = path.parent
            actual = {p.relative_to(base).as_posix() for p in base.rglob("*")
                      if p.is_file() and "__pycache__" not in p.parts and p.suffix != ".pyc"}
            if set(bundle) != actual:
                raise ValueError(f"Bundle files changed; review and update lock: {name}")
            for relative, digest in bundle.items():
                if not isinstance(relative, str) or "\\" in relative:
                    raise ValueError(f"Invalid bundle path: {name}")
                member = (base / relative).resolve()
                if not member.is_relative_to(base.resolve()) or not member.is_file():
                    raise ValueError(f"Bundle path outside skill or missing: {name}/{relative}")
                if not re.fullmatch(r"[a-f0-9]{64}", digest) or hashlib.sha256(member.read_bytes()).hexdigest() != digest:
                    raise ValueError(f"Bundle hash changed; review and update lock: {name}/{relative}")
    for path in [ROOT / "docs/agent-skills.md", ROOT / "AGENTS.md", *sorted((ROOT / ".agents/skills").glob("*/SKILL.md"))]:
        for target in re.findall(r"\[[^\]]*\]\(([^)]+)\)", path.read_text(encoding="utf-8")):
            if "://" in target or target.startswith("#"):
                continue
            relative = (path.parent / target.split("#", 1)[0]).resolve()
            if not relative.is_relative_to(ROOT) or not relative.is_file():
                raise ValueError(f"Broken local link in {path.relative_to(ROOT)}: {target}")
    print(f"PASS: {len(names)} project skills; discovery, frontmatter, source pins, hashes and local links")


if __name__ == "__main__":
    try:
        validate()
    except (ValueError, KeyError, TypeError, OSError) as error:
        print(f"FAIL: {error}", file=sys.stderr)
        sys.exit(1)
