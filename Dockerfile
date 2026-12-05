FROM node:24-slim AS frontend
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.7 /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev
COPY agentteam ./agentteam
COPY --from=frontend /build/dist ./frontend/dist
RUN groupadd --system agentteam && useradd --system --gid agentteam agentteam \
    && install -d -o agentteam -g agentteam /app/data
USER agentteam
EXPOSE 8000
CMD ["/app/.venv/bin/uvicorn", "agentteam.api:app", "--host", "0.0.0.0", "--port", "8000"]
