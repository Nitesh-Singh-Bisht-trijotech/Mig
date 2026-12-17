"""LangSmith tracing helpers: configuration, OpenAI client wrapping, and LangGraph run metadata."""
import os
from langsmith import traceable
from langsmith.wrappers import wrap_openai
from . import config  # loads .env


def is_tracing_enabled() -> bool:
    """Return True when LangSmith tracing is enabled via environment variables."""
    return config.env_bool("LANGSMITH_TRACING") or config.env_bool("LANGCHAIN_TRACING_V2")


def configure_tracing(default_project: str = "agent-sandbox") -> bool:
    """Initialize default LangSmith settings if tracing is enabled.

    Returns True if tracing is active.
    """
    enabled = is_tracing_enabled()
    if enabled and not config.env("LANGSMITH_PROJECT") and not config.env("LANGCHAIN_PROJECT"):
        os.environ["LANGSMITH_PROJECT"] = default_project
    return enabled


def run_config(
    base_config: dict,
    *,
    run_name: str | None = None,
    tags: list[str] | None = None,
    metadata: dict | None = None,
) -> dict:
    """Return a copy of base_config enriched with LangSmith run_name, tags, and metadata."""
    cfg = dict(base_config)
    if run_name:
        cfg["run_name"] = run_name
    if tags:
        existing_tags = list(cfg.get("tags") or [])
        cfg["tags"] = list(dict.fromkeys(existing_tags + [t for t in tags if t]))
    if metadata:
        clean_meta = {k: v for k, v in metadata.items() if v is not None}
        if clean_meta:
            merged = dict(cfg.get("metadata") or {})
            merged.update(clean_meta)
            cfg["metadata"] = merged
    return cfg


def wrap_openai_client(client):
    """Wrap an OpenAI client for LangSmith tracing when tracing is enabled."""
    return wrap_openai(client) if is_tracing_enabled() else client


__all__ = ["configure_tracing", "is_tracing_enabled", "run_config", "traceable", "wrap_openai_client"]
