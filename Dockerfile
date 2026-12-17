# syntax=docker/dockerfile:1

# ---- Stage 1: Build React + Vite frontend ----
FROM node:20-slim AS client-builder
WORKDIR /app/client

COPY client/package.json client/package-lock.json ./
RUN npm ci

COPY client/ ./
RUN npm run build


# ---- Stage 2: FastAPI server + built frontend ----
FROM python:3.12-slim AS runtime
WORKDIR /app/server

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=10000

COPY server/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY server/ ./
COPY --from=client-builder /app/client/dist /app/client/dist

EXPOSE 10000

CMD ["python", "run.py"]
