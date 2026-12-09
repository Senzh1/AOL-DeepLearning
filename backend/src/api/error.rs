//! API error type mapped to status codes and the envelope.

use axum::extract::{FromRequest, Request};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::de::DeserializeOwned;

use super::envelope::failure;
use crate::db::ConfirmError;
use crate::preprocess::PreprocessError;

const INTERNAL_MESSAGE: &str = "internal error";

#[derive(Debug)]
pub enum AppError {
    BadRequest(String),
    PayloadTooLarge,
    Unsupported,
    Unprocessable(String),
    NotFound,
    NotFoundRoute,
    MethodNotAllowed,
    Conflict(String),
    Internal(anyhow::Error),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        match self {
            AppError::BadRequest(m) => failure(StatusCode::BAD_REQUEST, &m),
            AppError::PayloadTooLarge => failure(StatusCode::PAYLOAD_TOO_LARGE, "file too large"),
            AppError::Unsupported => failure(
                StatusCode::UNSUPPORTED_MEDIA_TYPE,
                "unsupported image type (use JPEG, PNG or WebP)",
            ),
            AppError::Unprocessable(m) => failure(StatusCode::UNPROCESSABLE_ENTITY, &m),
            AppError::NotFound => failure(StatusCode::NOT_FOUND, "event not found"),
            AppError::NotFoundRoute => failure(StatusCode::NOT_FOUND, "not found"),
            AppError::MethodNotAllowed => {
                failure(StatusCode::METHOD_NOT_ALLOWED, "method not allowed")
            }
            AppError::Conflict(m) => failure(StatusCode::CONFLICT, &m),
            AppError::Internal(e) => {
                tracing::error!(error = ?e, "internal error");
                failure(StatusCode::INTERNAL_SERVER_ERROR, INTERNAL_MESSAGE)
            }
        }
    }
}

impl From<PreprocessError> for AppError {
    fn from(e: PreprocessError) -> Self {
        match e {
            PreprocessError::Unsupported => AppError::Unsupported,
            PreprocessError::Corrupt(m) => AppError::Unprocessable(format!("corrupt image: {m}")),
            PreprocessError::TooLarge => AppError::PayloadTooLarge,
        }
    }
}

impl From<ConfirmError> for AppError {
    fn from(e: ConfirmError) -> Self {
        match e {
            ConfirmError::NotFound => AppError::NotFound,
            ConfirmError::NotPending => {
                AppError::Conflict("event does not need confirmation".into())
            }
            ConfirmError::AlreadyConfirmed => AppError::Conflict("event already confirmed".into()),
            ConfirmError::Db(e) => AppError::Internal(e),
        }
    }
}

impl From<anyhow::Error> for AppError {
    fn from(e: anyhow::Error) -> Self {
        AppError::Internal(e)
    }
}

/// JSON extractor whose rejections use the envelope (422).
pub struct ApiJson<T>(pub T);

impl<S, T> FromRequest<S> for ApiJson<T>
where
    S: Send + Sync,
    T: DeserializeOwned,
{
    type Rejection = AppError;

    async fn from_request(req: Request, state: &S) -> Result<Self, AppError> {
        match axum::Json::<T>::from_request(req, state).await {
            Ok(axum::Json(v)) => Ok(ApiJson(v)),
            Err(e) if e.status() == StatusCode::PAYLOAD_TOO_LARGE => Err(AppError::PayloadTooLarge),
            Err(e) => Err(AppError::Unprocessable(e.body_text())),
        }
    }
}
