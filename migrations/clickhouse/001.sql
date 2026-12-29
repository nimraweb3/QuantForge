CREATE TABLE run_equity (
 run_id UUID, generation UInt64, event_ns Int64, nav_atoms Int64, cash_atoms Int64
) ENGINE = MergeTree
ORDER BY (run_id,generation,event_ns);
CREATE TABLE run_fills (
 run_id UUID, generation UInt64, event_ns Int64, order_id UInt64, side String,
 price_ticks Int64, quantity_lots Int64, fee_atoms Int64
) ENGINE = MergeTree ORDER BY (run_id,generation,event_ns,order_id);
