# QuantForge

Local quantitative research alpha for reproducible, long-only spot simulations. Includes one month of generated SYN/USD candles, a Rust replay engine, a Python experiment runner and a browser terminal. No accounts, brokerage connections or live market data.

![QuantForge research lab](docs/landing.png)

[Phone layout](docs/landing-mobile.png) · [Design brief and reference sites](docs/redesign.md)

Choose **Explore a backtest** to inspect hourly strategy returns. Columns are UTC days and rows are the hour each bar opens. Point to a cell or move with the arrow keys to read its closing equity. Press Enter to replay the matching journal event. The ring above the study represents four-hour moves in SYN/USD. Pause it with the round control or enable reduced motion.

Choose **Open the lab** for the complete workspace. Select the QuantForge wordmark to return to the public page.

Select a strategy name to load its ending equity and summary. The arrow opens the underlying fills. Expand the surface to inspect the market data shared by the runs. Choose a 12–72 hour lookback, then use the pointer, arrow keys or playback to move through time. The exact value is the trailing population standard deviation of hourly log returns, expressed as a percentage. The display uses centered smoothing and is excluded from strategy inputs.

The SvelteKit client lazy-loads a Three.js orthographic camera. The local server and portable report use the equivalent projection in JavaScript. Both paths draw the mesh on Canvas. Reduced motion disables the entrance animation and the camera sweep.

![Three simulated runs on aligned time axes](docs/comparison.png)

[Design references and interaction model](docs/research-design.md)

## Start offline

Install Rust with a working linker and Python 3.12. The core uses only their standard libraries. On Windows double-click [Start-QuantForge.cmd](Start-QuantForge.cmd). Alternatively, from the repository root run

```sh
python demo.py --open
```

The command builds the release binary, seeds three reports and opens http://127.0.0.1:8787. Stop with Ctrl+C. For a portable viewer, run the following after building.

```sh
python python/research.py seed
python python/snapshot.py
```

Open .local/QuantForge.html directly. This file embeds the three reports and their ZIP archives. In snapshot mode the strategy form saves a specification. The server mode executes it.

## Try a reproducible experiment

1. On Overview, select the 10 / 30 SMA crossover at 10 bp and open View backtest. Compare includes the second SMA run at 25 bp. Run 000002 holds 50 lots after execution. In the Equity view the dashed index tracks the underlying without costs or position sizing.
2. Use the side filter and search box in Fills, then select a row and use Replay event in the inspector. Choose New backtest, change target lots to 17 and run. Inspect Orders, Fills, Exposure and Replay. Set starting cash to one cent to inspect rejections.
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

## Inspect matching and allocation

**Book** replays a separate Rust FIFO session. The first 32 limit orders seed the book. Scrub through 240 further submissions at 100 ms intervals. Depth shows the best ten levels on each side. Imbalance is bid lots minus ask lots divided by total displayed lots. The tape identifies resting and incoming orders. Rebuild the source stream with `cargo run --locked --example depth`. CI compares every frame with the fixture.

![Order book and incoming trade tape](docs/book.png)

**Portfolio** uses two aligned strategy runs on the same instrument. Choose the number of training days to estimate a long-only minimum-variance allocation from hourly returns. The next hourly return is excluded. The two sleeves then drift without rebalancing. Compare the result with equal weights and individual strategies. Save analysis includes both run IDs, canonical hashes, training size and the held-out return curves. Repeatedly choosing a split based on the displayed results introduces selection bias.

![Portfolio training and evaluation](docs/portfolio.png)

## Reproduce a downloaded run

After building the release runner, use `python python/verify.py path/to/export.zip`. This checks archive membership and hashes before running the specification against the local dataset in a temporary workspace. It compares the event journal, derived CSVs, metrics and canonical digest. The binary hash is reported separately because builds may differ across hosts. Optional outputs that the local configuration does not regenerate are listed under `checksum_only`. Authorship requires separate verification.

## Release boundaries

Use only on a trusted local computer. No public deployment. The service stack is single-workspace, with development credentials, no OIDC, tenant RLS, signed URLs or full quotas. No external provider access, arbitrary strategy execution or licensed L2 data. The matching library is separate from candle replay and has no linked funds engine or amend path. External Arrow signals are exported for analysis only. Current runs use one fixed instrument and window. Progress uses polling. The Python optimizer and research modules are callable separately. The UI uses hash navigation and a shared JavaScript renderer, with SVG offline and ECharts and Monaco in service mode.

Remaining blueprint gates include full service integration tests, locked service dependencies and image digests, tenant isolation, fault injection, checkpoint recovery, Arrow ingestion, multi-asset optimization, provider-backed agents, historical book ingestion and tested restore procedures. Distributed streaming, orchestration and infrastructure automation remain conditional on scale.

## Publishing

Run `./publish.ps1` from PowerShell on a connected machine. The script checks the actual tip of nimraweb3/QuantForge on GitHub, checks for a single-parent sequence, and sends one commit per push to main. Each push requires a matching remote SHA before continuing. If interrupted, run the script again. It stops on divergence and never force-pushes. In the original managed checkout the separate Git directory is .local/history. In a normal clone it uses the current branch.

Run `./tests/publish.ps1` to exercise the sequence locally with simulated transport. This checks interruption at the third commit, resumption and repeat invocation without a network connection.
