use laravel::db::{self, Transaction};
use laravel::str::{self, Uuid};
use serde_json::Value;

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
pub async fn enqueue_event(
    tx: &mut Transaction<'_>,
    input: OutboxEventInput<'_>,
) -> laravel::Result<Uuid> {
    let event_id = str::uuid7();
    let branch_id = input.branch_id;
    let aggregate_type = input.aggregate_type;
    let aggregate_id = input.aggregate_id;
    let event_type = input.event_type;
    let payload = input.payload;
    let idempotency_key = input.idempotency_key;

    db::query!(
        tx,
        r#"
        INSERT INTO outbox_events (
            id, branch_id, aggregate_type, aggregate_id,
            event_type, payload, idempotency_key, status
        )
        VALUES (
            {event_id}, {branch_id}, {aggregate_type}, {aggregate_id},
            {event_type}, {payload}, {idempotency_key}, 'PENDING'
        )
        "#
    )
    .insert()
    .await?;

    let channel = OUTBOX_NOTIFY_CHANNEL;
    let event_id_str = event_id.to_string();

    db::query!(tx, "SELECT pg_notify({channel}::text, {event_id_str}::text)")
        .select_one()
        .await?;

    Ok(event_id)
}
