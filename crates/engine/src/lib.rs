use domain::Bar;
use execution::slipped;
use ledger::{value, Account};
use std::io::Write;
pub struct Config {
    pub hold: bool,
    pub fast: usize,
    pub slow: usize,
    pub cash: i128,
    pub fee: i64,
    pub slip: i64,
    pub latency: i64,
    pub cap: i64,
    pub lots: i64,
    pub ioc: bool,
}
struct Order {
    id: usize,
    buy: bool,
    remaining: i64,
    limit: i64,
    arrival: i64,
}
pub fn replay(bars: &[Bar], c: &Config, mut out: impl Write) -> std::io::Result<()> {
    assert!(
        c.fast > 0
            && c.fast < c.slow
            && c.slow <= 500
            && (1..=1000000000000).contains(&c.cash)
            && (0..=50000).contains(&c.fee)
            && (0..=50000).contains(&c.slip)
            && (1..=86400000000000).contains(&c.latency)
            && (1..=1000000).contains(&c.cap)
            && (1..=1000000).contains(&c.lots)
    );
    let mut a = Account {
        cash: c.cash,
        ..Default::default()
    };
    let mut pending: Option<Order> = None;
    let (mut fast, mut slow) = (0i64, 0i64);
    writeln!(out,"event_ns,kind,order_id,side,price_ticks,quantity_lots,fee_atoms,cash_atoms,position,basis,reserved,held,realized,fees,nav_atoms")?;
    for (i, b) in bars.iter().enumerate() {
        macro_rules! record {
            ($t:expr,$k:expr,$o:expr,$p:expr,$q:expr,$f:expr) => {{
                let order: Option<&Order> = $o;
                let (id, side) =
                    order.map_or((0, "-"), |o| (o.id, if o.buy { "buy" } else { "sell" }));
                writeln!(
                    out,
                    "{},{},{id},{side},{},{},{},{},{},{},{},{},{},{},{}",
                    $t,
                    $k,
                    $p,
                    $q,
                    $f,
                    a.cash,
                    a.lots,
                    a.basis,
                    a.reserved,
                    a.held,
                    a.realized,
                    a.fees,
                    a.cash + value($p, a.lots)
                )?;
            }};
        }
        if pending.as_ref().is_some_and(|o| o.arrival <= b.time) {
            let mut o = pending.take().unwrap();
            let p = slipped(b.open, o.buy, c.slip);
            let q = o.remaining.min(bars[i - 1].volume * c.cap / 1000000);
            if (o.buy && p > o.limit) || (!o.buy && p < o.limit) || p <= 0 {
                a.release();
                record!(b.time, "protection", Some(&o), b.open, o.remaining, 0);
            } else {
                if q > 0 {
                    let fee = a.fill(o.buy, p, q, c.fee);
                    o.remaining -= q;
                    if o.remaining > 0 {
                        assert!(a.reserve(o.buy, o.limit, o.remaining, c.fee))
                    }
                    record!(b.time, "fill", Some(&o), p, q, fee);
                }
                if o.remaining > 0 {
                    if c.ioc {
                        a.release();
                        record!(b.time, "ioc", Some(&o), b.open, o.remaining, 0)
                    } else {
                        pending = Some(o)
                    }
                }
            }
        }
        fast += b.close;
        slow += b.close;
        if i >= c.fast {
            fast -= bars[i - c.fast].close
        }
        if i >= c.slow {
            slow -= bars[i - c.slow].close
        }
        let target = if c.hold || (i + 1 >= c.slow && fast * c.slow as i64 > slow * c.fast as i64) {
            c.lots
        } else {
            0
        };
        if pending.is_none() && target != a.lots {
            let buy = target > a.lots;
            let q = (target - a.lots).abs();
            let limit = slipped(b.close, buy, 50000).max(1);
            let o = Order {
                id: i + 1,
                buy,
                remaining: q,
                limit,
                arrival: b.available.checked_add(c.latency).expect("clock overflow"),
            };
            if a.reserve(buy, limit, q, c.fee) {
                record!(b.available, "accepted", Some(&o), limit, q, 0);
                pending = Some(o)
            } else {
                record!(b.available, "rejected", Some(&o), limit, q, 0)
            }
        }
        if i + 1 == bars.len() {
            if let Some(o) = pending.take() {
                a.release();
                record!(
                    b.available,
                    "scenario_end",
                    Some(&o),
                    b.close,
                    o.remaining,
                    0
                )
            }
        }
        assert!(a.cash >= a.reserved && a.lots >= a.held);
        assert_eq!(a.cash + a.basis, c.cash + a.realized - a.fees);
        record!(b.available, "mark", None, b.close, 0, 0);
    }
    Ok(())
}
#[test]
fn causality() {
    let mut bars: Vec<_> = (0..4)
        .map(|i| Bar {
            time: i * 60000000000,
            available: (i + 1) * 60000000000,
            open: 10000,
            close: 10000,
            volume: 200,
        })
        .collect();
    bars[2].volume = 0;
    let mut out = vec![];
    replay(
        &bars,
        &Config {
            hold: true,
            fast: 1,
            slow: 2,
            cash: 100000,
            fee: 1000,
            slip: 200,
            latency: 1000000,
            cap: 10000,
            lots: 4,
            ioc: false,
        },
        &mut out,
    )
    .unwrap();
    let s = String::from_utf8(out).unwrap();
    assert!(s.contains("120000000000,fill,1,buy,10002,2,20,79976"));
    assert_eq!(s.matches(",fill,").count(), 1);
    assert!(s.contains("scenario_end"));
}
