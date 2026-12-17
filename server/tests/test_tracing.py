"""Tests for LangSmith tracing configuration, run metadata, and OpenAI client wrapping."""
import os
from core import tracing


def _clear_tracing_env(monkeypatch):
    for k in (
        "LANGSMITH_TRACING",
        "LANGCHAIN_TRACING_V2",
        "LANGSMITH_API_KEY",
        "LANGCHAIN_API_KEY",
        "LANGSMITH_PROJECT",
        "LANGCHAIN_PROJECT",
    ):
        monkeypatch.delenv(k, raising=False)


def test_is_tracing_enabled_reads_env(monkeypatch):
    _clear_tracing_env(monkeypatch)
    assert tracing.is_tracing_enabled() is False

    monkeypatch.setenv("LANGSMITH_TRACING", "true")
    assert tracing.is_tracing_enabled() is True

    monkeypatch.delenv("LANGSMITH_TRACING")
    monkeypatch.setenv("LANGCHAIN_TRACING_V2", "true")
    assert tracing.is_tracing_enabled() is True


def test_configure_tracing_sets_default_project_only_when_enabled(monkeypatch):
    _clear_tracing_env(monkeypatch)
    assert tracing.configure_tracing() is False
    assert "LANGSMITH_PROJECT" not in os.environ

    monkeypatch.setenv("LANGSMITH_TRACING", "true")
    assert tracing.configure_tracing("agent-sandbox") is True
    assert os.environ["LANGSMITH_PROJECT"] == "agent-sandbox"


def test_configure_tracing_preserves_existing_project(monkeypatch):
    _clear_tracing_env(monkeypatch)
    monkeypatch.setenv("LANGSMITH_TRACING", "true")
    monkeypatch.setenv("LANGSMITH_PROJECT", "custom-proj")
    assert tracing.configure_tracing("agent-sandbox") is True
    assert os.environ["LANGSMITH_PROJECT"] == "custom-proj"


def test_run_config_enriches_without_mutating_base():
    base = {"configurable": {"thread_id": "t1"}, "recursion_limit": 25}
    cfg = tracing.run_config(
        base,
        run_name="agent-sandbox-web",
        tags=["model:deepseek", "backend:local", "model:deepseek", ""],
        metadata={"conversation_id": "c1", "project_id": None, "thinking": False},
    )
    assert "run_name" not in base
    assert cfg["configurable"] == {"thread_id": "t1"}
    assert cfg["run_name"] == "agent-sandbox-web"
    assert cfg["tags"] == ["model:deepseek", "backend:local"]
    assert cfg["metadata"] == {"conversation_id": "c1", "thinking": False}


def test_wrap_openai_client_respects_tracing_flag(monkeypatch):
    _clear_tracing_env(monkeypatch)
    dummy = object()
    assert tracing.wrap_openai_client(dummy) is dummy

    called = {}

    def fake_wrap(client):
        called["client"] = client
        return "wrapped"

    monkeypatch.setenv("LANGSMITH_TRACING", "true")
    monkeypatch.setattr(tracing, "wrap_openai", fake_wrap)
    assert tracing.wrap_openai_client(dummy) == "wrapped"
    assert called["client"] is dummy
