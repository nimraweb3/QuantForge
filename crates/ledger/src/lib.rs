use domain::{PriceTicks, QtyLots};
#[derive(Default, Debug)]
pub struct Account {
    pub cash: i128,
    pub lots: i64,
    pub basis: i128,
    pub realized: i128,
    pub fees: i128,
    pub reserved: i128,
    pub held: i64,
}
pub fn value(price: i64, q: i64) -> i128 {
    PriceTicks(price).value(QtyLots(q)).unwrap().0
}
pub fn fee(v: i128, ppm: i64) -> i128 {
    (v * i128::from(ppm) + 500000) / 1000000
}
impl Account {
    pub fn reserve(&mut self, buy: bool, p: i64, q: i64, ppm: i64) -> bool {
        assert_eq!((self.reserved, self.held), (0, 0));
        if buy {
            let v = value(p, q);
            // Each lot can cause at most one half-cent rounding increment.
            let worst_fee = if ppm == 0 {
                0
            } else {
                (v * i128::from(ppm) + 500000 * i128::from(q)) / 1000000
            };
            let worst = v + worst_fee;
            if worst > self.cash {
                return false;
            }
            self.reserved = worst
        } else {
            if q > self.lots {
                return false;
            }
            self.held = q
        }
        true
    }
    pub fn release(&mut self) {
        self.reserved = 0;
        self.held = 0
    }
    pub fn fill(&mut self, buy: bool, p: i64, q: i64, ppm: i64) -> i128 {
        let v = value(p, q);
        let cost = fee(v, ppm);
        if buy {
            assert!(v + cost <= self.reserved);
            self.cash -= v + cost;
            self.lots += q;
            self.basis += v
        } else {
            assert!(q <= self.held);
            let basis = self.basis * i128::from(q) / i128::from(self.lots);
            self.basis -= basis;
            self.lots -= q;
            self.cash += v - cost;
            self.realized += v - basis
        }
        self.fees += cost;
        self.release();
        cost
    }
}
#[test]
fn golden() {
    let mut a = Account {
        cash: 100000,
        ..Default::default()
    };
    assert!(a.reserve(true, 10500, 2, 1000));
    assert_eq!(a.fill(true, 10002, 2, 1000), 20);
    assert_eq!((a.cash, a.lots, a.basis, a.reserved), (79976, 2, 20004, 0));
    assert!(!a.reserve(false, 10000, 3, 1000));
}
#[test]
fn split_reservations_survive_rounding() {
    for p in 1..300 {
        for ppm in [0, 1000, 5000, 50000] {
            let mut a = Account {
                cash: 100000,
                ..Default::default()
            };
            assert!(a.reserve(true, p, 11, ppm));
            a.cash = a.reserved;
            for remaining in (1..=11).rev() {
                a.fill(true, p, 1, ppm);
                if remaining > 1 {
                    assert!(a.reserve(true, p, remaining - 1, ppm))
                }
            }
        }
    }
}
