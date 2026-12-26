mod progress;

use std::{env, error::Error, path::PathBuf};

use axum::{
    Json, Router,
    extract::DefaultBodyLimit,
    routing::{get, put},
};
use serde::Serialize;
use sqlx::SqlitePool;
use tokio::net::TcpListener;

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    let bind_addr = env::var("BIND_ADDR").unwrap_or_else(|_| "127.0.0.1:8080".into());
    let database_path = env::var_os("DATABASE_PATH")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("progress.sqlite3"));

    let pool = progress::connect(&database_path).await?;
    let listener = TcpListener::bind(bind_addr).await?;

    eprintln!("API listening on {}", listener.local_addr()?);
    axum::serve(listener, app(pool)).await?;
    Ok(())
}

fn app(pool: SqlitePool) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .route("/api/progress", get(progress::get))
        .route("/api/progress/{lesson}", put(progress::save))
        .layer(DefaultBodyLimit::max(1024))
        .with_state(pool)
}

#[derive(Serialize)]
struct Health {
    status: &'static str,
}

async fn health() -> Json<Health> {
    Json(Health { status: "ok" })
}

#[cfg(test)]
mod tests;
