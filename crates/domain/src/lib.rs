#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct PriceTicks(pub i64);
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct QtyLots(pub i64);
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct MoneyAtoms(pub i128);
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct EpochNs(pub i64);
impl PriceTicks {
    pub fn value(self, q: QtyLots) -> Option<MoneyAtoms> {
        if self.0 <= 0 || q.0 < 0 {
            return None;
        }
        i128::from(self.0).checked_mul(q.0.into()).map(MoneyAtoms)
    }
}
#[derive(Clone, Copy, Debug)]
pub struct Bar {
    pub time: i64,
    pub available: i64,
    pub open: i64,
    pub close: i64,
    pub volume: i64,
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn grid() {
        assert_eq!(PriceTicks(10002).value(QtyLots(2)), Some(MoneyAtoms(20004)));
        assert!(PriceTicks(-1).value(QtyLots(1)).is_none());
    }
}
