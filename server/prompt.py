"""Loads the assistant's system prompt from prompts/system.md so you can edit it without changing code.
The file is read each time a question starts, so edits apply to the next question without a restart."""
import datetime
from pathlib import Path
import config

DEFAULT_FILE = Path(__file__).resolve().parent / "prompts" / "system.md"
FALLBACK = ("You are a helpful AI assistant with a private sandbox (bash, read_file, write_file). Uploaded files are in "
            "uploads/. Save files you make for the user in outputs/ (mkdir -p outputs); they are delivered automatically. "
            "Answer only from what you actually read or computed, say when you are unsure, and reply briefly when done.")


def load_system_prompt(today=None):
    path = Path(config.env("SYSTEM_PROMPT_FILE", str(DEFAULT_FILE)))
    try:
        text = path.read_text(encoding="utf-8")
    except OSError:
        return FALLBACK
    today = today or datetime.date.today()
    values = {
        "assistant_name": config.env("ASSISTANT_NAME", "an AI assistant"),
        "model": config.env("DEEPSEEK_MODEL", "deepseek-v4-pro"),
        "date": f"{today:%A, %B} {today.day}, {today.year}",
    }
    for key, value in values.items():
        text = text.replace("{" + key + "}", value)
    return text