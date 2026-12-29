demo:
    python demo.py

test:
    cargo fmt --check
    cargo clippy --all-targets -- -D warnings
    cargo test --locked
    cargo build --release --locked
    python -m unittest discover tests

infra-up:
    docker compose up --build -d

seed:
    python python/seed.py
    python python/research.py seed
    python python/snapshot.py

bench:
    cargo run --release --example bench -p runner
