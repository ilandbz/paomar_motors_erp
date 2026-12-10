use serde_json::Value;
use sqlx::{Postgres, Transaction};
use uuid::Uuid;

pub const OUTBOX_NOTIFY_CHANNEL: &str = "paomar_outbox";

pub struct OutboxEventInput<'a> {
    pub branch_id: Uuid,
    pub aggregate_type: &'a str,
    pub aggregate_id: Uuid,
    pub event_type: &'a str,
    pub payload: Value,
    pub idempotency_key: &'a str,
}

/// Inserts an event into `outbox_events` and emits a PostgreSQL `NOTIFY`
/// inside the caller's active ACID transaction.
pub async fn enqueue_outbox_event(
    tx: &mut Transaction<'_, Postgres>,
    input: OutboxEventInput<'_>,
) -> Result<Uuid, sqlx::Error> {
    let event_id = Uuid::now_v7();

    sqlx::query(
        r#"
        INSERT INTO outbox_events (
            id, branch_id, aggregate_type, aggregate_id,
            event_type, payload, idempotency_key, status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING')
        "#,
    )
    .bind(event_id)
    .bind(input.branch_id)
    .bind(input.aggregate_type)
    .bind(input.aggregate_id)
    .bind(input.event_type)
    .bind(input.payload)
    .bind(input.idempotency_key)
    .execute(&mut **tx)
    .await?;

    sqlx::query("SELECT pg_notify($1, $2)")
        .bind(OUTBOX_NOTIFY_CHANNEL)
        .bind(event_id.to_string())
        .execute(&mut **tx)
        .await?;

    Ok(event_id)
}
