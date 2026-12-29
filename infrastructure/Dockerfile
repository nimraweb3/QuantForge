FROM rust:1.96-bookworm AS core
WORKDIR /qf
COPY Cargo.toml Cargo.lock ./
COPY crates crates
RUN cargo build --locked --release
FROM core AS backend
COPY apps/api apps/api
RUN cargo build --release --manifest-path apps/api/Cargo.toml
FROM debian:bookworm-slim AS api
WORKDIR /qf
COPY fixtures fixtures
COPY --from=backend /qf/apps/api/target/release/qf-api /usr/local/bin/qf-api
USER 10001
ENTRYPOINT ["qf-api"]
FROM python:3.12-slim-bookworm AS worker
WORKDIR /qf
RUN pip install --no-cache-dir uv==0.7.12
COPY pyproject.toml .
RUN uv sync --no-dev
COPY python python
COPY fixtures fixtures
COPY --from=core /qf/target/release/runner target/release/runner
RUN mkdir .local && chown 10001 .local
ENV PATH="/qf/.venv/bin:$PATH"
USER 10001
CMD ["python","python/worker.py"]
FROM node:22.18-bookworm-slim AS terminal
WORKDIR /qf
RUN npm install -g pnpm@10.15.1
COPY apps/terminal .
RUN pnpm install --no-frozen-lockfile && pnpm check && pnpm build
USER node
CMD ["node","build"]
