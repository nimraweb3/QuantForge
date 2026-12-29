use engine::{replay, Config};
fn main() {
    let args: Vec<_> = std::env::args().skip(1).collect();
    let [file, strategy, fast, slow, cash, fee, slip, latency, cap, lots, tif] = args.as_slice()
    else {
        panic!("bars.csv sma|hold fast slow cents fee_ppm slip_ppm latency_ns cap_ppm lots gtc|ioc")
    };
    assert!(matches!(strategy.as_str(), "sma" | "hold") && matches!(tif.as_str(), "gtc" | "ioc"));
    let c = Config {
        hold: strategy == "hold",
        fast: fast.parse().unwrap(),
        slow: slow.parse().unwrap(),
        cash: cash.parse().unwrap(),
        fee: fee.parse().unwrap(),
        slip: slip.parse().unwrap(),
        latency: latency.parse().unwrap(),
        cap: cap.parse().unwrap(),
        lots: lots.parse().unwrap(),
        ioc: tif == "ioc",
    };
    let bars = market_data::parse(&std::fs::read_to_string(file).unwrap()).unwrap();
    replay(&bars, &c, std::io::BufWriter::new(std::io::stdout().lock())).unwrap();
}
