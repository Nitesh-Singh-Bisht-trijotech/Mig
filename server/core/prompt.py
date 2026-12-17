"""Loads the assistant's system prompt from prompts/system.md so you can edit it without changing code.
The file is read each time a question starts, so edits apply to the next question without a restart."""
import datetime
from pathlib import Path
from . import config
from .skills_loader import get_skill_registry

DEFAULT_FILE = Path(__file__).resolve().parent.parent / "prompts" / "system.md"
FALLBACK = (
    "You are TrijotechAI, a specialized SAP BW to SAP Business Data Cloud (BDC) Migration Architect. "
    "You have a private sandbox (bash, read_file, write_file) and migration skills tools "
    "(list_skills, read_skill, read_reference, search_skills, delegate_task). "
    "Uploaded customer files are in uploads/. Save deliverables in outputs/ so they appear in downloads. "
    "Run migration intake before recommending a route, cite source URLs and SAP Notes, and never execute or approve a production migration."
)


def load_system_prompt(today=None):
    path = Path(config.env("SYSTEM_PROMPT_FILE", str(DEFAULT_FILE)))
    try:
        text = path.read_text(encoding="utf-8")
    except OSError:
        return FALLBACK
    today = today or datetime.date.today()
    registry = get_skill_registry()
    values = {
        "assistant_name": config.env("ASSISTANT_NAME", "TrijotechAI Migration Architect"),
        "model": config.env("LLM_MODEL") or config.env("DEEPSEEK_MODEL", "deepseek-v4-pro"),
        "date": f"{today:%A, %B} {today.day}, {today.year}",
        "skills_count": str(len(registry.skills)),
        "skills_index": registry.compact_index() if registry.available else "(no skills loaded)",
    }
    for key, value in values.items():
        text = text.replace("{" + key + "}", value)
    return text