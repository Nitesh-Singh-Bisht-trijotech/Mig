# Agent Sandbox

Ask questions about your files. An AI model works in an isolated sandbox, can run code and make reports, and
remembers each conversation. Two folders:

    server/   Python: FastAPI web API, the agent (LangGraph), sandboxes (Daytona, Docker, local), command-line tools, tests
    client/   React + Vite + Tailwind web interface (already built into client/dist)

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
    python qa.py --file data.json --thread demo

## Tests
    cd server && pytest

## Safety notes
- Accounts: passwords are hashed (scrypt); sessions are HttpOnly cookies; every conversation, file and download is
  checked against the signed-in user.
- The local sandbox is not isolated. It is disabled on the server unless `ALLOW_LOCAL_BACKEND=true` (single-user use only).
- If you expose the server beyond your own computer, put HTTPS in front, set `COOKIE_SECURE=true`, and use daytona or docker.
- Settings (limits, registration, ports) are documented in `server/.env.example`.
