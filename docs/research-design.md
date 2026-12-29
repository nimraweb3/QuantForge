# Research and comparison screens

The first screen should answer what caused an execution. The second should isolate what changed between experiments.

| Reference reviewed | Interaction adapted |
| --- | --- |
| [QuantConnect results](https://www.quantconnect.com/docs/v2/cloud-platform/backtesting/results) | Inspect individual fill events within one order and export evidence. |
| [TradingView strategy reports](https://www.tradingview.com/support/folders/43000587044/) | See price signals and transaction data in one workspace, with a distinct comparison benchmark. |
| [TradeStation performance reports](https://help.tradestation.com/10_00/eng/tradestationhelp/spr_tma_reports/about_spr_report.htm) | Separate run-level risk from individual trade execution. |

## Research

Persistent project explorer on the left. Price, volume and moving averages share an hourly axis. The blotter beneath the chart controls the right-hand inspector. Multiple partial fills can share one order ID, so selection follows event sequence. Simulated order timestamps and bar closes remain distinct. The export always follows the selected run.

## Compare

The explorer stays in place. Three normalized equity paths and three drawdown paths share dates and colors. The matrix below shows full-run net results and execution assumptions. Labels distinguish changes of chart window from changes to the underlying experiment. Only the synthetic SYN/USD fixture is supported.
