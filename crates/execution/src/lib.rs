pub fn slipped(p: i64, buy: bool, ppm: i64) -> i64 {
    let ticks = (p * ppm + 999999) / 1000000;
    if buy {
        p + ticks
    } else {
        p - ticks
    }
}
#[test]
fn adverse() {
    assert_eq!(slipped(10000, true, 200), 10002);
    assert_eq!(slipped(10001, false, 200), 9998);
}

use std::collections::{BTreeMap, HashSet, VecDeque};
type Levels = BTreeMap<i64, VecDeque<(u64, u64, i64)>>;
#[derive(Default)]
pub struct Book {
    levels: [Levels; 2],
    seen: HashSet<u64>,
}
impl Book {
    pub fn cancel(&mut self, id: u64) -> bool {
        for side in &mut self.levels {
            let mut removed = false;
            side.retain(|_, queue| {
                queue.retain(|x| {
                    removed |= x.0 == id;
                    x.0 != id
                });
                !queue.is_empty()
            });
            if removed {
                return true;
            }
        }
        false
    }
    pub fn submit(
        &mut self,
        id: u64,
        owner: u64,
        buy: bool,
        p: i64,
        mut q: i64,
        ioc: bool,
    ) -> Result<Vec<(u64, i64, i64)>, &'static str> {
        if p <= 0 || q <= 0 || !self.seen.insert(id) {
            return Err("invalid order");
        }
        let opposite = &mut self.levels[(!buy) as usize];
        let mut tape = vec![];
        while q > 0 {
            let Some(mut level) = opposite.first_entry() else {
                break;
            };
            let price = level.key().abs();
            if (buy && price > p) || (!buy && price < p) {
                break;
            }
            let queue = level.get_mut();
            let maker = queue.front_mut().unwrap();
            if maker.1 == owner {
                return Ok(tape);
            }
            let size = q.min(maker.2);
            maker.2 -= size;
            q -= size;
            tape.push((maker.0, price, size));
            if maker.2 == 0 {
                queue.pop_front();
            }
            if queue.is_empty() {
                level.remove();
            }
        }
        if !ioc && q > 0 {
            self.levels[buy as usize]
                .entry(if buy { -p } else { p })
                .or_default()
                .push_back((id, owner, q))
        }
        Ok(tape)
    }
}
#[test]
fn priority() {
    let mut b = Book::default();
    for i in 1..=3 {
        b.submit(i, 1, false, if i == 3 { 99 } else { 100 }, 2, false)
            .unwrap();
    }
    assert_eq!(
        b.submit(4, 2, true, 100, 5, true).unwrap(),
        vec![(3, 99, 2), (1, 100, 2), (2, 100, 1)]
    );
    assert!(b.submit(5, 1, true, 100, 1, true).unwrap().is_empty());
    assert!(b.cancel(2));
    assert!(!b.cancel(2));
}

impl Book {
    /// Best first, with aggregate lots and number of resting orders.
    pub fn depth(&self, buy: bool, n: usize) -> Vec<(i64, i128, usize)> {
        self.levels[buy as usize]
            .iter()
            .take(n)
            .map(|(p, q)| (p.abs(), q.iter().map(|v| i128::from(v.2)).sum(), q.len()))
            .collect()
    }
}
#[test]
fn depth_tracks_partial_sweep_and_cancel() {
    let mut b = Book::default();
    for (i, p) in [(1, 90), (2, 92), (3, 92)] {
        b.submit(i, i, true, p, 5, false).unwrap();
    }
    assert_eq!(b.depth(true, 1), [(92, 10, 2)]);
    assert_eq!(b.submit(4, 3, false, 89, 12, false).unwrap(), [(2, 92, 5)]);
    assert_eq!(b.depth(true, 2), [(92, 5, 1), (90, 5, 1)]);
    assert!(b.depth(false, 1).is_empty());
    assert!(b.cancel(3));
    assert_eq!(b.submit(5, 5, false, 89, 8, true).unwrap(), [(1, 90, 5)]);
    assert!(b.depth(true, 1).is_empty() && b.depth(false, 1).is_empty());
    assert!(b.submit(5, 5, true, 90, 1, false).is_err());
}
