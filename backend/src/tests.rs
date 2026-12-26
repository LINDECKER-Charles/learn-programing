use axum::{
    Router,
    body::{Body, to_bytes},
    http::{Request, StatusCode, header::AUTHORIZATION},
};
use serde_json::{Value, json};
use tower::ServiceExt;

use super::{app, progress};

async fn request(
    router: &Router,
    method: &str,
    path: &str,
    profile: Option<&str>,
    body: Value,
) -> (StatusCode, Value) {
    let mut builder = Request::builder()
        .method(method)
        .uri(path)
        .header("Content-Type", "application/json");
    if let Some(profile) = profile {
        builder = builder.header(AUTHORIZATION, format!("Bearer {profile}"));
    }
    let request = builder.body(Body::from(body.to_string())).unwrap();
    let response = router.clone().oneshot(request).await.unwrap();
    let status = response.status();
    let body = to_bytes(response.into_body(), 4096).await.unwrap();
    (status, serde_json::from_slice(&body).unwrap())
}

#[tokio::test]
async fn serves_health_and_empty_progress() {
    let directory = tempfile::tempdir().unwrap();
    let pool = progress::connect(&directory.path().join("test.sqlite3"))
        .await
        .unwrap();
    let router = app(pool);

    assert_eq!(
        request(&router, "GET", "/api/health", None, Value::Null).await,
        (StatusCode::OK, json!({"status": "ok"}))
    );
    assert_eq!(
        request(
            &router,
            "GET",
            "/api/progress",
            Some("new-profile"),
            Value::Null
        )
        .await,
        (StatusCode::OK, json!({"completed": {}}))
    );
}

#[tokio::test]
async fn persists_the_best_percentage_per_profile_and_lesson() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("test.sqlite3");
    let pool = progress::connect(&path).await.unwrap();
    let router = app(pool.clone());
    let profile = Some("first-profile");
    let expected = (
        StatusCode::OK,
        json!({"completed": {
            "variables": {"score": 4, "total": 6},
            "memory": {"score": 3, "total": 3}
        }}),
    );

    for (score, total) in [(1, 3), (2, 3), (3, 5), (4, 6), (0, 3)] {
        assert_eq!(
            request(
                &router,
                "PUT",
                "/api/progress/variables",
                profile,
                json!({"score": score, "total": total})
            )
            .await
            .0,
            StatusCode::OK
        );
    }
    assert_eq!(
        request(
            &router,
            "PUT",
            "/api/progress/memory",
            profile,
            json!({"score": 3, "total": 3})
        )
        .await,
        expected
    );
    drop(router);
    pool.close().await;

    let router = app(progress::connect(&path).await.unwrap());
    assert_eq!(
        request(&router, "GET", "/api/progress", profile, Value::Null).await,
        expected
    );
    assert_eq!(
        request(
            &router,
            "GET",
            "/api/progress",
            Some("other-profile"),
            Value::Null
        )
        .await,
        (StatusCode::OK, json!({"completed": {}}))
    );
}

#[tokio::test]
async fn rejects_invalid_ids_and_scores() {
    let directory = tempfile::tempdir().unwrap();
    let pool = progress::connect(&directory.path().join("test.sqlite3"))
        .await
        .unwrap();
    let router = app(pool);

    assert_eq!(
        request(&router, "GET", "/api/progress", None, Value::Null).await,
        (
            StatusCode::UNAUTHORIZED,
            json!({"error": "invalid_profile"})
        )
    );
    assert_eq!(
        request(
            &router,
            "GET",
            "/api/progress",
            Some("with space"),
            Value::Null
        )
        .await,
        (
            StatusCode::UNAUTHORIZED,
            json!({"error": "invalid_profile"})
        )
    );
    assert_eq!(
        request(
            &router,
            "PUT",
            "/api/progress/with%20space",
            Some("valid-profile"),
            json!({"score": 1, "total": 3})
        )
        .await,
        (StatusCode::BAD_REQUEST, json!({"error": "invalid_id"}))
    );
    assert_eq!(
        request(
            &router,
            "PUT",
            "/api/progress/variables",
            Some("valid-profile"),
            json!({"score": 4, "total": 3})
        )
        .await,
        (StatusCode::BAD_REQUEST, json!({"error": "invalid_score"}))
    );
    assert_eq!(
        request(
            &router,
            "PUT",
            "/api/progress/variables",
            Some("valid-profile"),
            json!({"score": 0, "total": 0})
        )
        .await,
        (StatusCode::BAD_REQUEST, json!({"error": "invalid_score"}))
    );
}
