"""Read-only loader and search index for the SAP BW to BDC migration skills library."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
from . import config

DEFAULT_SKILLS_ROOT = Path(__file__).resolve().parent.parent / "skills"
DOMAIN_LABELS = {
    "bw": "SAP BW Specialist (BW 7.x, BW on HANA, BW/4HANA)",
    "bdc": "SAP BDC Specialist (Business Data Cloud, Datasphere, BW Bridge, Databricks, SAC)",
    "bw_bdc_migration": "BW-to-BDC Migration Specialist (Intake, Route Selection, Lift/Shift, Bridge, Rebuild, Cutover)",
}
MAX_SKILL_OUTPUT = 16000


@dataclass(frozen=True)
class SkillInfo:
    domain: str
    name: str
    description: str
    rel_path: str
    directory: Path
    skill_file: Path
    references: tuple[str, ...]


def _parse_frontmatter(text: str) -> tuple[dict[str, str], str]:
    """Extract simple key/value metadata from leading --- frontmatter without external YAML deps."""
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return {}, text
    meta: dict[str, str] = {}
    end_idx = None
    current_key = None
    for idx in range(1, len(lines)):
        line = lines[idx]
        if line.strip() == "---":
            end_idx = idx
            break
        if ":" in line and not line.startswith((" ", "\t", "-")):
            k, v = line.split(":", 1)
            current_key = k.strip()
            meta[current_key] = v.strip().strip('"').strip("'")
        elif current_key and line.strip().startswith("- "):
            prev = meta.get(current_key, "")
            item = line.strip()[2:].strip()
            meta[current_key] = f"{prev}, {item}" if prev else item
    body = "\n".join(lines[end_idx + 1 :]) if end_idx is not None else text
    return meta, body


def _normalize_domain(domain: str | None) -> str | None:
    if not domain:
        return None
    d = domain.strip().lower().replace("-", "_")
    aliases = {
        "bw": "bw",
        "bdc": "bdc",
        "migration": "bw_bdc_migration",
        "bw_bdc_migration": "bw_bdc_migration",
        "bw-bdc-migration": "bw_bdc_migration",
    }
    return aliases.get(d, d)


def _short_desc(text: str, max_chars: int = 120) -> str:
    s = " ".join((text or "").split())
    if not s:
        return ""
    first = re.split(r"(?<=[.!?])\s+", s, maxsplit=1)[0]
    if len(first) <= max_chars:
        return first
    return first[: max_chars - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…"


class SkillRegistry:
    """Indexes SKILL.md and references/*.md files under server/skills/."""

    def __init__(self, root: str | Path | None = None):
        env_root = config.env("SKILLS_DIR")
        self.root = Path(root or env_root or DEFAULT_SKILLS_ROOT).resolve()
        self.skills: list[SkillInfo] = []
        self._by_key: dict[str, SkillInfo] = {}
        self._load()

    @property
    def available(self) -> bool:
        return len(self.skills) > 0

    def _load(self) -> None:
        self.skills.clear()
        self._by_key.clear()
        if not self.root.is_dir():
            return
        for domain in ("bw", "bdc", "bw_bdc_migration"):
            domain_dir = self.root / domain
            if not domain_dir.is_dir():
                continue
            for skill_dir in sorted(p for p in domain_dir.iterdir() if p.is_dir()):
                skill_file = skill_dir / "SKILL.md"
                if not skill_file.is_file():
                    continue
                raw = skill_file.read_text(encoding="utf-8", errors="replace")
                meta, _ = _parse_frontmatter(raw)
                name = meta.get("name") or skill_dir.name
                desc = meta.get("description") or ""
                refs_dir = skill_dir / "references"
                refs: list[str] = []
                if refs_dir.is_dir():
                    refs = sorted(
                        p.relative_to(skill_dir).as_posix()
                        for p in refs_dir.rglob("*.md")
                        if p.is_file()
                    )
                rel_path = f"{domain}/{skill_dir.name}"
                info = SkillInfo(
                    domain=domain,
                    name=name,
                    description=desc,
                    rel_path=rel_path,
                    directory=skill_dir,
                    skill_file=skill_file,
                    references=tuple(refs),
                )
                self.skills.append(info)
                self._by_key[rel_path.lower()] = info
                self._by_key[skill_dir.name.lower()] = info
                self._by_key[name.lower()] = info

    def resolve_skill(self, skill: str) -> SkillInfo | None:
        key = (skill or "").strip().strip("/").lower()
        if key.endswith("/skill.md"):
            key = key[:-9]
        return self._by_key.get(key)

    def compact_index(self, domain: str | None = None) -> str:
        """Short prompt-friendly index of skills (names + 1-line descriptions)."""
        dom = _normalize_domain(domain)
        items = [s for s in self.skills if dom is None or s.domain == dom]
        if not items:
            return "(no migration skills loaded)"
        lines: list[str] = []
        current_dom = None
        for s in items:
            if s.domain != current_dom:
                current_dom = s.domain
                lines.append(f"### {DOMAIN_LABELS.get(current_dom, current_dom)}")
            lines.append(f"- `{s.rel_path}`: {_short_desc(s.description)}")
        return "\n".join(lines)

    def list_skills(self, domain: str | None = None) -> str:
        dom = _normalize_domain(domain)
        if dom and dom not in DOMAIN_LABELS:
            return f"error: unknown domain '{domain}'. Valid domains: bw, bdc, bw_bdc_migration"
        items = [s for s in self.skills if dom is None or s.domain == dom]
        if not items:
            return "No skills found."
        out: list[str] = []
        current_dom = None
        for s in items:
            if s.domain != current_dom:
                current_dom = s.domain
                out.append(f"## {DOMAIN_LABELS.get(current_dom, current_dom)}")
            refs = ", ".join(s.references) if s.references else "(none)"
            out.append(f"- **{s.rel_path}** ({s.name}): {s.description}\n  References: {refs}")
        return "\n".join(out)

    def read_skill(self, skill: str) -> str:
        info = self.resolve_skill(skill)
        if not info:
            return (
                f"error: unknown skill '{skill}'. "
                "Call list_skills() to see valid skill identifiers like 'bw_bdc_migration/migration-intake'."
            )
        text = info.skill_file.read_text(encoding="utf-8", errors="replace").strip()
        if info.references:
            refs_block = "\n".join(f"- {r}" for r in info.references)
            text += f"\n\n## Available Reference Files\nUse read_reference('{info.rel_path}', '<ref>') to inspect:\n{refs_block}"
        return text[:MAX_SKILL_OUTPUT]

    def read_reference(self, skill: str, reference: str) -> str:
        if skill.strip().lower() in ("sources", "sources.md"):
            return self.read_sources()
        info = self.resolve_skill(skill)
        if not info:
            return f"error: unknown skill '{skill}'."
        req = (reference or "").strip().lstrip("/")
        if not req:
            refs = "\n".join(f"- {r}" for r in info.references) or "(none)"
            return f"Available references for {info.rel_path}:\n{refs}"
        candidates = [req]
        if not req.startswith("references/"):
            candidates.append(f"references/{req}")
        if not req.endswith(".md"):
            candidates.extend([f"{c}.md" for c in list(candidates)])
        target: Path | None = None
        for cand in candidates:
            p = (info.directory / cand).resolve()
            if info.directory in p.parents and p.is_file():
                target = p
                break
        if target is None:
            refs = ", ".join(info.references) or "(none)"
            return f"error: reference '{reference}' not found in {info.rel_path}. Available: {refs}"
        text = target.read_text(encoding="utf-8", errors="replace").strip()
        if len(text) > MAX_SKILL_OUTPUT:
            return text[:MAX_SKILL_OUTPUT] + "\n...[truncated]"
        return text

    def read_sources(self) -> str:
        p = self.root / "SOURCES.md"
        if not p.is_file():
            return "error: SOURCES.md not found."
        return p.read_text(encoding="utf-8", errors="replace").strip()[:MAX_SKILL_OUTPUT]

    def search_skills(self, query: str, domain: str | None = None, max_matches: int = 25) -> str:
        q = (query or "").strip()
        if not q:
            return "error: query must not be empty."
        dom = _normalize_domain(domain)
        if dom and dom not in DOMAIN_LABELS:
            return f"error: unknown domain '{domain}'. Valid domains: bw, bdc, bw_bdc_migration"
        try:
            rx = re.compile(q, re.I)
        except re.error:
            rx = re.compile(re.escape(q), re.I)
        matches: list[str] = []
        for s in self.skills:
            if dom and s.domain != dom:
                continue
            files = [s.skill_file] + [s.directory / r for r in s.references]
            for f in files:
                if not f.is_file():
                    continue
                rel = f.relative_to(self.root).as_posix()
                for lineno, line in enumerate(f.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
                    if rx.search(line):
                        matches.append(f"{rel}:{lineno}: {line.strip()}")
                        if len(matches) >= max_matches:
                            return "\n".join(matches) + f"\n...[truncated at {max_matches} matches]"
        return "\n".join(matches) if matches else f"No matches found for '{query}'."

    def summary_data(self) -> dict:
        domains = []
        for dom_key, dom_label in DOMAIN_LABELS.items():
            dom_skills = [
                {
                    "name": s.name,
                    "path": s.rel_path,
                    "description": s.description,
                    "references": list(s.references),
                }
                for s in self.skills
                if s.domain == dom_key
            ]
            domains.append({"id": dom_key, "label": dom_label, "skills": dom_skills})
        return {
            "available": self.available,
            "total_skills": len(self.skills),
            "total_references": sum(len(s.references) for s in self.skills),
            "domains": domains,
        }


_DEFAULT_REGISTRY: SkillRegistry | None = None


def get_skill_registry() -> SkillRegistry:
    global _DEFAULT_REGISTRY
    if _DEFAULT_REGISTRY is None:
        _DEFAULT_REGISTRY = SkillRegistry()
    return _DEFAULT_REGISTRY
