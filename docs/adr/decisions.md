# QuantForge • alpha decisions

1. Immutable runs. SHA-256 covers exact input bytes, sorted compact JSON parameters and deterministic output bytes. Keep UUIDs and machine details outside that digest.
2. USD cents per lot. Use integer ticks, whole lots and i128 balance math. Fees round half up per fill. No leverage.
3. Single ordered hourly stream. At a boundary publish the preceding close before processing the open. A decision takes positive simulated latency. No intrabar path.
4. PostgreSQL leases with fencing for service mode. Offline mode has a single local executor.
5. Only compiled templates. No public user code, brokerage endpoints or real funds.
6. Provider-neutral plans require explicit approval. Zero external spend by default.
7. Separate simulated bar fills from standalone price-time matching. Never infer historical queue position from candles.
