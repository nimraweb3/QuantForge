use std::time::Instant;
fn main() {
    let csv = include_str!("../../../fixtures/synthetic/bars.csv");
    let input = market_data::parse(csv).unwrap();
    let bars: Vec<_> = input
        .iter()
        .cycle()
        .take(1000000)
        .enumerate()
        .map(|(i, b)| {
            let mut bar = *b;
            bar.time = input[0].time + i as i64 * market_data::HOUR;
            bar.available = bar.time + market_data::HOUR;
            bar
        })
        .collect();
    let c = engine::Config {
        hold: false,
        fast: 10,
        slow: 30,
        cash: 1000000,
        fee: 1000,
        slip: 200,
        latency: 1000000,
        cap: 10000,
        lots: 50,
        ioc: false,
    };
    let mut samples = vec![];
    for _ in 0..5 {
        let start = Instant::now();
        engine::replay(std::hint::black_box(&bars), &c, std::io::sink()).unwrap();
        samples.push(start.elapsed().as_micros());
    }
    println!("{samples:?}");
}
