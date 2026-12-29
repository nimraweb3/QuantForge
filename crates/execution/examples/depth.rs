//! Independent synthetic limit order stream, one incoming order every 100 ms.
use execution::Book;
fn main() {
    let mut b = Book::default();
    let mut state = 731_u64;
    let mut sample = |limit| {
        state = state.wrapping_mul(6364136223846793005).wrapping_add(1);
        (state >> 32) % limit
    };
    println!("[");
    for id in 1..=272_u64 {
        let opening = id <= 32;
        let buy = if opening { id % 2 == 1 } else { sample(2) == 0 };
        let ioc = !opening && id % 3 == 0;
        let distance = if opening {
            id.div_ceil(2) as i64
        } else if ioc {
            -3
        } else {
            sample(10) as i64 + 1
        };
        let price = 10000 + if buy { -distance } else { distance };
        let qty = 1 + sample(if ioc { 70 } else { 40 }) as i64;
        let tape = b.submit(id, id, buy, price, qty, ioc).unwrap();
        if opening {
            continue;
        }
        let levels = |side| {
            b.depth(side, 10)
                .into_iter()
                .map(|(p, q, n)| [p, q as i64, n as i64])
                .collect::<Vec<_>>()
        };
        let trades = tape
            .into_iter()
            .map(|(maker, p, q)| [maker as i64, p, q])
            .collect::<Vec<_>>();
        let comma = if id == 272 { "" } else { "," };
        println!(
            "[{id},{buy},{ioc},{price},{qty},{:?},{:?},{trades:?}]{comma}",
            levels(true),
            levels(false)
        );
    }
    println!("]");
}
