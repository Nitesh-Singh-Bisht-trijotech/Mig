"""Start the web app: python run.py   (serves the API and, if built, the React UI)."""
import uvicorn
from core import config

if __name__ == "__main__":
    uvicorn.run("api.main:create_app", factory=True, host=config.env("HOST", "127.0.0.1"), port=config.env_int("PORT", 8002))
