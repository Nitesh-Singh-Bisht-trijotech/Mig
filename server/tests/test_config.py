"""Tests that .env values become CLI defaults and that flags still override them."""
import importlib
import pytest


def reload_qa(monkeypatch, **env):
    for k in ["SANDBOX_BACKEND", "DOCKER_IMAGE", "THREAD", "CHECKPOINT_DB", "MAX_STEPS", "APPROVE", "LLM_API_KEY"]:
        monkeypatch.delenv(k, raising=False)
    for k, v in env.items():
        monkeypatch.setenv(k, v)
    from core import qa
    return importlib.reload(qa)


def test_env_values_become_defaults(monkeypatch):
    qa = reload_qa(monkeypatch, SANDBOX_BACKEND="docker", THREAD="proj", MAX_STEPS="40", APPROVE="true",
                   DOCKER_IMAGE="my-image", CHECKPOINT_DB="my.db")
    a = qa.parse_args([])
    assert (a.backend, a.thread, a.max_steps, a.approve, a.image, a.db) == ("docker", "proj", 40, True, "my-image", "my.db")


def test_cli_flags_override_env(monkeypatch):
    qa = reload_qa(monkeypatch, SANDBOX_BACKEND="docker", THREAD="proj")
    a = qa.parse_args(["--backend", "local", "--thread", "other"])
    assert (a.backend, a.thread) == ("local", "other")


def test_defaults_without_env(monkeypatch):
    a = reload_qa(monkeypatch).parse_args([])
    assert (a.backend, a.thread, a.max_steps, a.approve) == ("auto", "default", 0, False)


def test_missing_key_gives_friendly_error(monkeypatch):
    from core import config
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    with pytest.raises(SystemExit, match=".env.example"):
        config.require("LLM_API_KEY")
