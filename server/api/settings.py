"""Server settings, read from .env / environment variables."""
from dataclasses import dataclass, field
from core import config


def _default_models():
    default_m = config.env("LLM_MODEL") or config.env("DEEPSEEK_MODEL", "deepseek-v4-pro")
    raw = config.env("AVAILABLE_MODELS", "")
    models = [m.strip() for m in raw.split(",") if m.strip()] if raw else [default_m]
    if default_m not in models:
        models.insert(0, default_m)
    return models


@dataclass
class Settings:
    database_url: str = ""             # PostgreSQL connection string (DATABASE_URL)
    data_dir: str = "data"
    backend: str = "auto"              # daytona | docker | local | auto
    image: str = "python:3.12-slim"
    allow_local: bool = False          # the local backend is NOT isolated: keep off on shared servers
    allow_registration: bool = True
    max_steps_cap: int = 25            # per-question step ceiling for users; 0 = users may run unlimited
    run_timeout_seconds: int = 300     # wall-clock timeout per run in seconds; 0 = unlimited
    max_run_tokens: int = 200000       # per-run input+output token ceiling; 0 = unlimited
    loop_repeat_threshold: int = 3     # consecutive identical tool results before breaking; 0 = disabled
    alert_webhook_url: str = ""        # optional webhook URL for loop/error alerts
    max_upload_mb: int = 25
    approval_timeout: int = 300        # seconds to wait for Approve/Deny before denying
    idle_minutes: int = 30             # idle sandboxes are closed after this long
    auto_stop_minutes: int = 60        # Daytona idle auto-stop
    exec_timeout: int = 120            # command execution timeout in seconds
    cookie_secure: bool = False        # set true when served over HTTPS
    max_runs_per_user: int = 5
    available_models: list[str] = field(default_factory=_default_models)

    @classmethod
    def from_env(cls):
        return cls(
            database_url=config.env("DATABASE_URL", "") or "",
            data_dir=config.env("DATA_DIR", "data"), backend=config.env("SANDBOX_BACKEND", "auto"),
            image=config.env("DOCKER_IMAGE", "python:3.12-slim"),
            allow_local=config.env_bool("ALLOW_LOCAL_BACKEND", False),
            allow_registration=config.env_bool("ALLOW_REGISTRATION", True),
            max_steps_cap=config.env_int("MAX_STEPS_CAP", 25),
            run_timeout_seconds=config.env_int("RUN_TIMEOUT_SECONDS", 300),
            max_run_tokens=config.env_int("MAX_RUN_TOKENS", 200000),
            loop_repeat_threshold=config.env_int("LOOP_REPEAT_THRESHOLD", 3),
            alert_webhook_url=config.env("ALERT_WEBHOOK_URL", "") or "",
            max_upload_mb=config.env_int("MAX_UPLOAD_MB", 25),
            approval_timeout=config.env_int("APPROVAL_TIMEOUT", 300), idle_minutes=config.env_int("IDLE_MINUTES", 30),
            auto_stop_minutes=config.env_int("DAYTONA_AUTO_STOP_MINUTES", 60),
            exec_timeout=config.env_int("EXEC_TIMEOUT", 120),
            cookie_secure=config.env_bool("COOKIE_SECURE", False),
            max_runs_per_user=config.env_int("MAX_RUNS_PER_USER", 5))
