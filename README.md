# QuantForge

Local quantitative research alpha for reproducible, long-only spot simulations. Includes one month of generated SYN/USD candles, a Rust replay engine, a Python experiment runner and a browser terminal. No accounts, brokerage connections or live market data.

![QuantForge running on synthetic data](docs/terminal.png)

## Start offline

Install Rust with a working linker and Python 3.12. The core uses only their standard libraries. From the repository root run

```sh
python demo.py --open
```

On Windows double-click Start-QuantForge.cmd. The command builds the release binary, seeds three reports and opens http://127.0.0.1:8787. Stop with Ctrl+C. For a portable viewer, run the following after building.

```sh
python python/research.py seed
python python/snapshot.py
```

Open .local/QuantForge.html directly. This file embeds the three reports and their ZIP archives. In snapshot mode the strategy form saves a specification. The server mode executes it.

## Try a reproducible experiment

1. Open SMA crossover 000003, with a 10 bp fee. Compare with 000001 at 25 bp. Run 000002 holds 50 lots after execution. The dashed index tracks the underlying without costs or position sizing.
2. Use the side filter and search box in Fills, then select Replay to inspect the corresponding event. Choose Strategies, change target lots to 17 and run. Inspect Orders, Fills, Exposure and Replay. Set starting cash to one cent to inspect rejections.
3. Export the ZIP and extract spec.json. Run `python python/research.py path/to/spec.json` in this checkout. Compare the printed canonical digest with manifest.json. Each replay verifies the bundled dataset. The digest covers sorted compact JSON parameters, exact bar bytes and the entire CSV journal. UUID, executable hash, timestamps of files and ZIP metadata can differ.
4. Check results under .local/runs-v2. The default SMA golden fixture has 744 hourly marks, 74 fills, $94.99 fees and $12,110.07 ending NAV on $10,000 synthetic capital. This is a regression fixture, with no prediction of future returns.

## Model and units

See [decisions](docs/adr/decisions.md), [bar contract](contracts/bar_v1.md) and [HTTP contract](contracts/openapi.yaml). The CLI accepts partial specifications using defaults in python/research.py. Service clients send every field and a UUID Idempotency-Key. Cash is in cents. Costs and participation use parts per million. Positive latency is in nanoseconds. All spec integers fit safely in JavaScript. Journal and bar values use decimal strings.

Signals observe closed bars only. The first open at or after arrival can fill against a cap derived from previously visible volume. Each strategy has one outstanding target order. GTC orders continue until filled, protected out or cancelled at the end, even if the signal changes. Protection uses a 5% band with outward tick rounding. IOC cancels a residual after one eligible open. A buy reserves maximum notional plus a fee bound allowing one rounding per lot. Fees round half up per fill. Realized PnL uses average entry cost with integer division, with fees reported separately. Final inventory remains marked. Only mark rows determine the NAV series.

Risk statistics use hourly simple returns, zero risk-free rate and 8,760 hours per year. Drawdown includes initial capital. Empirical hourly VaR uses nearest rank at 95%, CVaR averages all losses at or above it. Turnover is total traded notional divided by initial cash. The factor view uses full-sample momentum quintiles for descriptive next-hour returns. The Fee test view compares runs with identical parameters except fees. The portable viewer includes nine rates per strategy, from zero to 50 basis points. It verifies the replay digest and metrics against each baseline before writing the HTML. It spends nothing and uses no LLM.

## Optional service stack

This integration needs package registry access, Docker Compose and validation before deployment. Create a fresh local environment once, then build.

```sh
python python/setup_env.py
docker compose up --build
```

Use http://localhost:3000 after seeded jobs complete. The SvelteKit Node server proxies same-origin calls to Axum. PostgreSQL inserts a job in the run transaction. The Python worker leases jobs for 90 seconds, runs a fixed Rust template, creates Parquet and Arrow outputs, verifies a MinIO archive and publishes with a fencing token. ClickHouse receives equity and fill projections after publication. Local Postgres caches the ZIP and event JSON for this small demo. Retries stop after three attempts. A cancellation prevents publication. Failed analytical projections require manual rebuild. Migrations initialize fresh volumes only.

For telemetry set OTEL_ENDPOINT=http://otel:4318 in .env and run `docker compose --profile monitoring up --build`. Grafana uses http://localhost:3001 and DASH_SECRET. Prometheus scrapes qf_queue_depth. The collector prints worker replay spans.

## Verification

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test --locked
cargo build --locked --release
python -m unittest discover tests
python benchmarks/run.py
```

With Playwright and Chromium installed run `node tests/browser.cjs`. Set QF_CHROME=1 to use installed Chrome. It bridges requests to the real offline HTTP handler over standard input. This checks page behavior independently of socket transport. Use `uv run python tests/columnar.py` for the optional research suite. The [benchmark](benchmarks/local.json) is a five-sample compute-only measurement with a discarded journal. It excludes file reads, CSV formatting to disk, databases and HTTP. Compiler optimizations can eliminate discarded work.

## Release boundaries

Use only on a trusted local computer. No public deployment. The service stack is single-workspace, with development credentials, no OIDC, tenant RLS, signed URLs or full quotas. No external provider access, arbitrary strategy execution or licensed L2 data. The matching library is separate from candle replay and has no funds engine, amend path or interactive depth UI. External Arrow signals are exported for analysis only. Current runs use one fixed instrument and window. Progress uses polling. The Python optimizer and research modules are callable separately. The UI uses hash navigation and a shared JavaScript renderer, with SVG offline and ECharts and Monaco in service mode.

Remaining blueprint gates include full service integration tests, locked service dependencies and image digests, tenant isolation, fault injection, checkpoint recovery, Arrow ingestion, broader factor and portfolio UI, provider-backed agents, book replay and tested restore procedures. Distributed streaming, orchestration and infrastructure automation remain conditional on scale.

## Git handoff

For a bundle-only checkout run `git clone QuantForge.bundle QuantForge`. Inside a bundle clone set origin with `git remote set-url origin https://github.com/nimraweb3/QuantForge.git`. In the original restricted workspace use `git --git-dir=.local/history log --oneline` to see the separate commit history. On a connected Windows machine run `./publish.ps1` to push committed main to the specified GitHub remote and verify its head. The script never force-pushes or stages changes.
