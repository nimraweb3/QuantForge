# QuantForge | Portfolio design prompt

Act as a product designer, motion designer and frontend engineer. Redesign QuantForge for a quantitative researcher reviewing a synthetic strategy and an engineering reviewer exploring its implementation. Within five seconds the reviewer should see the project identity, a memorable visualization driven by real simulation output, and a clear path to inspecting a trade or launching a backtest.

Before coding, study finance and data visualization work on Dribbble and compare it with working research platforms. Record what each reference changes in the design. Develop an original composition, typography system, iconography and palette. Use no copied layouts, logos, screenshots or fabricated performance claims.

Build a distinctive research overview around an interactive Three.js visualization of historical simulation data. Give the geometry a financial meaning. Include time navigation, values, units, camera motion with user control, a static fallback and reduced-motion support. Keep numerical tables and precise two-dimensional charts available. Use animation to explain changes in selection and information hierarchy. Avoid decorative particle backgrounds, stock dashboard cards, superfluous badges and generic AI copy.

Unify the overview, backtest inspector, comparison, portfolio, factor lab, replay, exchange book and cost studies. Preserve deep links, exports, strategy editing and the Rust runner. Label the synthetic dataset and distinguish the portable report from the executable server. Use legible type, tabular figures, strong focus states and touch-friendly controls. Make the narrow layout a deliberate composition.

Validate desktop and mobile in Chrome. Inspect screenshots, exercise navigation and data changes, and check the existing end-to-end tests. Document limitations. Commit each coherent change separately and publish to nimraweb3/QuantForge one commit at a time with remote verification.

## Reference decisions

- [Dribbble trading dashboards](https://dribbble.com/search/Trading-Dashboard) informed the split between a large visual focus and restrained navigation. Use a charcoal ground, cool lilac workspace controls and warmer highlights for the tallest ridges.
- [QuantConnect reporting](https://www.quantconnect.com/docs/v2/cloud-platform/backtesting/report) informed the hierarchy of return, risk, cost and execution evidence. Preserve direct access to the ledger.
- [Plotly surface plots](https://plotly.com/javascript/3d-surface-plots/) informed the use of colored contours to communicate height. Time and lookback define the two horizontal axes. Height encodes historical hourly volatility. Add a moving sample and an exact readout.
