use domain::Bar;
pub const HOUR: i64 = 3600000000000;
pub fn parse(s: &str) -> Result<Vec<Bar>, &'static str> {
    let mut rows = Vec::new();
    let mut next = None;
    for row in s.lines().skip(1) {
        let fields: Vec<i64> = row
            .split(',')
            .map(str::parse)
            .collect::<Result<_, _>>()
            .map_err(|_| "invalid integer")?;
        let &[time, available, open, high, low, close, volume] = fields.as_slice() else {
            return Err("schema");
        };
        if time < 0
            || next.is_some_and(|v| v != time)
            || time.checked_add(HOUR) != Some(available)
            || low < 1
            || high > 1000000000
            || low > open.min(close)
            || high < open.max(close)
            || !(0..=1000000000).contains(&volume)
        {
            return Err("invalid bar or gap");
        }
        next = Some(available);
        rows.push(Bar {
            time,
            available,
            open,
            close,
            volume,
        });
    }
    if rows.is_empty() {
        return Err("empty");
    }
    Ok(rows)
}
#[test]
fn rejects() {
    let row = "0,3600000000000,1,2,1,2,0";
    assert!(parse(&format!("header\n{row}\n{row}")).is_err());
    assert!(parse("header\n0,1,10,9,1,2,1").is_err());
}
