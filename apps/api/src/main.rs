use axum::{
    extract::{DefaultBodyLimit, Path, State},
    http::{HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sqlx::PgPool;
use uuid::Uuid;
type Reply = Result<Json<Value>, StatusCode>;
const ERR: StatusCode = StatusCode::SERVICE_UNAVAILABLE;
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Spec {
    strategy: String,
    fast: u16,
    slow: u16,
    fee: u32,
    slip: u32,
    cash: u64,
    cap: u32,
    lots: u32,
    latency: u64,
    tif: String,
}
async fn submit(
    State(db): State<PgPool>,
    headers: HeaderMap,
    Json(s): Json<Spec>,
) -> Result<(StatusCode, Json<Value>), StatusCode> {
    let id: Uuid = headers
        .get("idempotency-key")
        .and_then(|h| h.to_str().ok())
        .and_then(|s| s.parse().ok())
        .ok_or(StatusCode::BAD_REQUEST)?;
    if !matches!(s.strategy.as_str(), "hold" | "sma")
        || !matches!(s.tif.as_str(), "gtc" | "ioc")
        || s.fast == 0
        || s.fast >= s.slow
        || s.slow > 500
        || s.fee > 50000
        || s.slip > 50000
        || !(1..=1000000).contains(&s.cap)
        || !(1..=1000000).contains(&s.lots)
        || !(1..=1000000000000).contains(&s.cash)
        || !(1..=86400000000000).contains(&s.latency)
    {
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }
    let state:String=sqlx::query_scalar("INSERT INTO run(id,spec) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET spec=run.spec WHERE run.spec=excluded.spec RETURNING state").bind(id).bind(json!(s)).fetch_optional(&db).await.map_err(|_|ERR)?.ok_or(StatusCode::CONFLICT)?;
    Ok((
        StatusCode::ACCEPTED,
        Json(json!({"run_id":id,"state":state})),
    ))
}
async fn list(State(db): State<PgPool>) -> Reply {
    let rows:Vec<Value>=sqlx::query_scalar("SELECT summary FROM run WHERE state='succeeded' ORDER BY created_at DESC,id DESC LIMIT 100").fetch_all(&db).await.map_err(|_|ERR)?;
    Ok(Json(Value::Array(rows)))
}
async fn status(State(db): State<PgPool>, Path(id): Path<Uuid>) -> Reply {
    let row:Value=sqlx::query_scalar("SELECT coalesce(summary,'{}'::jsonb)||jsonb_build_object('run_id',id,'state',state,'events',events) FROM run WHERE id=$1").bind(id).fetch_optional(&db).await.map_err(|_|ERR)?.ok_or(StatusCode::NOT_FOUND)?;
    Ok(Json(row))
}
async fn cancel(State(db): State<PgPool>, Path(id): Path<Uuid>) -> Reply {
    sqlx::query("UPDATE run SET state='cancelled' WHERE id=$1 AND state IN ('queued','running')")
        .bind(id)
        .execute(&db)
        .await
        .map_err(|_| ERR)?;
    status(State(db), Path(id)).await
}
async fn archive(
    State(db): State<PgPool>,
    Path(id): Path<Uuid>,
) -> Result<([(&'static str, &'static str); 1], Vec<u8>), StatusCode> {
    let bytes: Vec<u8> =
        sqlx::query_scalar("SELECT archive FROM run WHERE id=$1 AND state='succeeded'")
            .bind(id)
            .fetch_optional(&db)
            .await
            .map_err(|_| ERR)?
            .ok_or(StatusCode::NOT_FOUND)?;
    Ok(([("content-type", "application/zip")], bytes))
}
async fn metrics(State(db): State<PgPool>) -> Result<String, StatusCode> {
    let n: i64 = sqlx::query_scalar("SELECT count(*) FROM run WHERE state='queued'")
        .fetch_one(&db)
        .await
        .map_err(|_| ERR)?;
    Ok(format!("qf_queue_depth {n}\n"))
}
#[tokio::main]
async fn main() {
    let db = PgPool::connect(&std::env::var("DATABASE_URL").unwrap())
        .await
        .unwrap();
    let bars: Vec<std::collections::HashMap<String, String>> =
        csv::Reader::from_path("fixtures/synthetic/bars.csv")
            .unwrap()
            .deserialize()
            .map(Result::unwrap)
            .collect();
    let dataset: Value =
        serde_json::from_slice(&std::fs::read("fixtures/synthetic/manifest.json").unwrap())
            .unwrap();
    let app = Router::new()
        .route("/metrics", get(metrics))
        .route("/v1/runs", get(list).post(submit))
        .route("/v1/runs/{id}", get(status))
        .route("/v1/runs/{id}/cancel", post(cancel))
        .route("/v1/runs/{id}/export.zip", get(archive))
        .route("/v1/bars", get(move || async move { Json(bars) }))
        .route(
            "/v1/datasets",
            get(move || async move { Json(vec![dataset]) }),
        )
        .layer(DefaultBodyLimit::max(2048))
        .with_state(db);
    axum::serve(
        tokio::net::TcpListener::bind("0.0.0.0:8080").await.unwrap(),
        app,
    )
    .await
    .unwrap();
}
