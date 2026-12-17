# TrijoTech SAP BW → BDC Migration Agent

Specialized AI migration architect for **SAP BW (7.x, BW on HANA, BW/4HANA) to SAP Business Data Cloud (BDC), Datasphere, BW Bridge, and SAP Databricks**. Backed by a curated skills library (`server/skills/`), domain specialist subagents (`bw`, `bdc`, `migration`), an isolated sandbox for analyzing uploaded object inventories and Readiness Check exports, and artifact/deliverable generation.

    server/   Python: FastAPI web API (api/), LangGraph agent & skills loader (core/), sandboxes (sandboxes/), scripts/, tests/
    client/   React + Vite + Tailwind web interface (built into client/dist)

## Run the web app
    cd server
    pip install -r requirements.txt
    cp .env.example .env          # add DEEPSEEK_API_KEY and DAYTONA_API_KEY; set SANDBOX_BACKEND=daytona
    python run.py                 # open http://127.0.0.1:8000

`python run.py` serves the API and the built interface from `client/dist`. No Node.js is needed to use it.

## Change the interface (needs Node.js)
    cd client
    npm install
    npm run build                 # rebuilds client/dist, which the server serves
    npm run dev                   # live reload at http://localhost:5173; run the server too (it handles /api)

## Command-line version (optional)
    cd server
    python -m core.qa --file scripts/demo.json --thread demo

## Tests & Migration Evals
    cd server && pytest tests/test_migration.py
    cd server && python -m core.evals --suite migration --dry-run

## Safety notes
- Accounts: passwords are hashed (scrypt); sessions are HttpOnly cookies; every conversation, file and download is
  checked against the signed-in user.
- The local sandbox is not isolated. It is disabled on the server unless `ALLOW_LOCAL_BACKEND=true` (single-user use only).
- If you expose the server beyond your own computer, put HTTPS in front, set `COOKIE_SECURE=true`, and use daytona or docker.
- Settings (limits, registration, ports) are documented in `server/.env.example`.
