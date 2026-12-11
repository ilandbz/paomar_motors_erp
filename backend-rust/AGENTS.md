# Paomar Motor's ERP — Core Backend (Laravel for Rust)

This service is a decoupled API-first **Laravel for Rust (`laravel-rust` 0.3)** application serving `/api/v1` for the React SPA (`../frontend-react`) and future mobile app, paired with `../worker-go` for asynchronous SUNAT XMLDSig signing and real-time WebSockets/SSE via PostgreSQL Transactional Outbox.

## Project Layout

- `src/app.rs` — `Application::configure()`, migrations, schema, `/api/v1` routing, and JSON error rendering.
- `src/routes/` — Route definitions (`api.rs`, `health.rs`).
- `src/http/handlers/` — Lean, resource-oriented HTTP handlers (`auth`, `health`, `inventory`, `pos_sales`, `workshop_vouchers`, `workshop_settlements`).
- `src/http/middleware/` — Custom HTTP middleware.
- `src/actions/` — ACID transactional domain operations (`inventory`, `outbox`).
- `src/support/` — Domain types, errors (`#[derive(Status)]`), RBAC session helpers, and Docker/systemd secret loaders.
- `src/config/` — Typed `#[config::section]` files (`database.rs`, `cors.rs`, `server.rs`).
- `src/console/` — Artisan-style console commands.
- `database/migrations/` — Forward-only PostgreSQL migrations compiled into the binary (`0001`–`0007`).
- `tests/` — Feature & unit tests (`#[laravel::test]`).

## Commands

- Run tests: `cargo test`
- List routes: `laravel route:list` (or `cargo run -- route:list`)
- Run migrations: `laravel migrate --database migrator` (or `./paomar-backend migrate --database migrator --force` in production)
- Start server: `laravel serve` (or `./paomar-backend`)
- Lint / format: `cargo clippy --all-targets` / `cargo fmt`
