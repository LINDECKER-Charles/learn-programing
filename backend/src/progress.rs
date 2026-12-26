use std::{collections::BTreeMap, path::Path as FilePath};

use axum::{
    Json,
    extract::{Path, State},
    http::{
        HeaderMap, HeaderValue, StatusCode,
        header::{AUTHORIZATION, CACHE_CONTROL, WWW_AUTHENTICATE},
    },
    response::{IntoResponse, Response},
};
use serde::{Deserialize, Serialize};
use sqlx::{
    SqlitePool,
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
};

#[derive(Deserialize, Serialize)]
pub(crate) struct Score {
    score: u16,
    total: u16,
}

#[derive(Serialize)]
pub(crate) struct Progress {
    completed: BTreeMap<String, Score>,
}

impl IntoResponse for Progress {
    fn into_response(self) -> Response {
        ([(CACHE_CONTROL, "no-store")], Json(self)).into_response()
    }
}

pub(crate) enum ApiError {
    Unauthorized,
    InvalidId,
    InvalidScore,
    Database(sqlx::Error),
}

#[derive(Serialize)]
struct ErrorBody {
    error: &'static str,
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, error) = match self {
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, "invalid_profile"),
            Self::InvalidId => (StatusCode::BAD_REQUEST, "invalid_id"),
            Self::InvalidScore => (StatusCode::BAD_REQUEST, "invalid_score"),
            Self::Database(error) => {
                eprintln!("Progress database error: {error}");
                (StatusCode::INTERNAL_SERVER_ERROR, "database_error")
            }
        };
        let mut response = (
            status,
            [(CACHE_CONTROL, "no-store")],
            Json(ErrorBody { error }),
        )
            .into_response();
        if status == StatusCode::UNAUTHORIZED {
            response
                .headers_mut()
                .insert(WWW_AUTHENTICATE, HeaderValue::from_static("Bearer"));
        }
        response
    }
}

impl From<sqlx::Error> for ApiError {
    fn from(error: sqlx::Error) -> Self {
        Self::Database(error)
    }
}

pub(crate) async fn connect(path: &FilePath) -> Result<SqlitePool, sqlx::Error> {
    let options = SqliteConnectOptions::new()
        .filename(path)
        .create_if_missing(true);
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await?;

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS lesson_progress (
            profile TEXT NOT NULL,
            lesson TEXT NOT NULL,
            score INTEGER NOT NULL,
            total INTEGER NOT NULL CHECK(total BETWEEN 1 AND 100),
            PRIMARY KEY(profile, lesson),
            CHECK(score BETWEEN 0 AND total)
        )",
    )
    .execute(&pool)
    .await?;

    Ok(pool)
}

pub(crate) async fn get(
    State(pool): State<SqlitePool>,
    headers: HeaderMap,
) -> Result<Progress, ApiError> {
    let profile = profile_id(&headers)?;
    Ok(load(&pool, profile).await?)
}

pub(crate) async fn save(
    State(pool): State<SqlitePool>,
    Path(lesson): Path<String>,
    headers: HeaderMap,
    Json(result): Json<Score>,
) -> Result<Progress, ApiError> {
    let profile = profile_id(&headers)?;
    if !valid_id(&lesson) {
        return Err(ApiError::InvalidId);
    }
    if !(1..=100).contains(&result.total) || result.score > result.total {
        return Err(ApiError::InvalidScore);
    }

    // Compare percentages using integers so changing the quiz length preserves the best result.
    sqlx::query(
        "INSERT INTO lesson_progress(profile, lesson, score, total) VALUES (?, ?, ?, ?)
         ON CONFLICT(profile, lesson) DO UPDATE SET score = excluded.score, total = excluded.total
         WHERE (excluded.score * lesson_progress.total, excluded.total)
             > (lesson_progress.score * excluded.total, lesson_progress.total)",
    )
    .bind(profile)
    .bind(lesson)
    .bind(result.score)
    .bind(result.total)
    .execute(&pool)
    .await?;

    Ok(load(&pool, profile).await?)
}

async fn load(pool: &SqlitePool, profile: &str) -> Result<Progress, sqlx::Error> {
    let rows = sqlx::query_as::<_, (String, u16, u16)>(
        "SELECT lesson, score, total FROM lesson_progress WHERE profile = ?",
    )
    .bind(profile)
    .fetch_all(pool)
    .await?;

    let completed = rows
        .into_iter()
        .map(|(lesson, score, total)| (lesson, Score { score, total }))
        .collect();
    Ok(Progress { completed })
}

fn profile_id(headers: &HeaderMap) -> Result<&str, ApiError> {
    let (scheme, profile) = headers
        .get(AUTHORIZATION)
        .and_then(|header| header.to_str().ok())
        .and_then(|header| header.split_once(' '))
        .ok_or(ApiError::Unauthorized)?;
    let profile = profile.trim_start_matches(' ');
    if scheme.eq_ignore_ascii_case("bearer") && valid_id(profile) {
        Ok(profile)
    } else {
        Err(ApiError::Unauthorized)
    }
}

fn valid_id(id: &str) -> bool {
    (1..=64).contains(&id.len())
        && id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_'))
}
