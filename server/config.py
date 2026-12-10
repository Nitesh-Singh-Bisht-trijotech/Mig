"""Loads settings from a .env file (next to these scripts). Real environment variables win over .env."""
import os
from dotenv import load_dotenv

load_dotenv()


def env(name, default=None):
    v = os.environ.get(name)
    return default if v in (None, "") else v


def env_bool(name, default=False):
    v = env(name)
    return default if v is None else v.strip().lower() in ("1", "true", "yes", "on")


def env_int(name, default):
    try:
        return int(env(name, default))
    except ValueError:
        return default


def require(name):
    v = env(name)
    if v is None:
        raise SystemExit(f"Missing {name}. Copy .env.example to .env and fill it in.")
    return v
