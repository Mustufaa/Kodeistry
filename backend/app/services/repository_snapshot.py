"""Read a bounded snapshot with the repository's GitHub App installation."""
import asyncio
import base64
from dataclasses import dataclass
from pathlib import PurePosixPath
import re

import httpx

from app.github.auth import get_installation_access_token
from app.github.client import GITHUB_API_URL, GitHubClient
from app.services.fix_workflow import redact, valid_path

SOURCE = set("""
.py .pyi .js .jsx .ts .tsx .mjs .cjs .vue .svelte .astro .html .css .scss
.java .kt .kts .go .rs .rb .php .swift .scala .c .h .cc .cpp .hpp .cs .m
.dart .sql .sh .bash .ps1 .lua .ex .exs .clj .fs .r .pl .tf .sol .graphql
""".split())
IGNORE = {"vendor", "node_modules", "dist", "build", "coverage", "generated", "target", "venv", "__pycache__"}
MAX_FILES = 120
MAX_FILE_BYTES = 60_000
MAX_SOURCE_BYTES = 360_000
SHA = re.compile("[0-9a-f]{40}")


@dataclass
class Snapshot:
    commit: str
    files: dict[str, list[str]]
    partial: bool


def source_path(name: str) -> bool:
    path = PurePosixPath(name.lower())
    return (
        valid_path(name) and name.isprintable()
        and not any(part.startswith(".") or part in IGNORE for part in path.parts)
        and not path.name.endswith((".min.js", ".min.css", ".generated.ts", ".pb.go"))
        and (path.suffix in SOURCE or path.name in {"dockerfile", "makefile"})
    )


async def fetch_snapshot(repo, installation_id: int) -> Snapshot:
    if not re.fullmatch(r"[\w-]+/[\w.-]+", repo.full_name, re.ASCII):
        raise ValueError("Invalid repository")
    token = await get_installation_access_token(installation_id)
    base = f"{GITHUB_API_URL}/repos/{repo.full_name}"
    async with httpx.AsyncClient(headers=GitHubClient._headers(token), timeout=30) as client:
        async def get(path, **params):
            response = await client.get(base + path, params=params)
            response.raise_for_status()
            return response.json()

        # A renamed repository's old name could now identify a different project.
        if (await get(""))["id"] != repo.github_repository_id:
            raise ValueError("Sync the repository again")
        latest = (await get("/commits", per_page=1))[0]
        commit, tree = latest["sha"], latest["commit"]["tree"]["sha"]
        if not SHA.fullmatch(commit) or not SHA.fullmatch(tree):
            raise ValueError("Invalid snapshot")
        listing = await get(f"/git/trees/{tree}", recursive=1)
        result = Snapshot(commit, {}, bool(listing.get("truncated")))
        selected = []
        remaining = MAX_SOURCE_BYTES
        for item in listing["tree"]:
            if item["mode"] not in {"100644", "100755"} or not source_path(item["path"]):
                continue
            size = item.get("size", 0)
            if not size:
                continue
            if len(selected) >= MAX_FILES or size > min(remaining, MAX_FILE_BYTES):
                result.partial = True
                continue
            remaining -= size
            selected.append(item)

        async def read(item):
            sha = item["sha"]
            if not SHA.fullmatch(sha):
                raise ValueError("Invalid file")
            blob = await get(f"/git/blobs/{sha}")
            if blob["sha"] != sha or blob["encoding"] != "base64":
                raise ValueError("Unexpected blob")
            raw = base64.b64decode(blob["content"])
            if len(raw) != item["size"] or b"\0" in raw:
                return []
            try:
                content = raw.decode("utf-8")
            except UnicodeDecodeError:
                return []
            # Keep line numbers stable when masking multiline private keys.
            content = re.sub(
                r"-----BEGIN [^\n]*PRIVATE KEY-----.*?-----END [^\n]*PRIVATE KEY-----",
                lambda m: "[REDACTED]" + "\n" * m[0].count("\n"), content, flags=re.S,
            )
            return [redact(line) for line in content.splitlines()]

        for offset in range(0, len(selected), 4):
            batch = selected[offset:offset + 4]
            lines = await asyncio.gather(*(read(item) for item in batch))
            for item, source in zip(batch, lines):
                if source:
                    result.files[item["path"]] = source
                else:
                    result.partial = True
        if not result.files:
            raise ValueError("No supported source files found")
        return result
