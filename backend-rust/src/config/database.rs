use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

use crate::support::secrets::read_secret_or_env;

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);
    let max_connections: u32 = env.get("DB_MAX_CONNECTIONS").unwrap_or(20);

    let app_url = read_secret_or_env(env, "DATABASE_URL", "DATABASE_URL_FILE").unwrap_or_else(|| {
        "postgres://paomar_app:CHANGE_ME_LOCAL_ONLY@127.0.0.1:5432/paomar_erp".to_owned()
    });

    database
        .add_connection(
            "postgres",
            ConnectionConfig::new(app_url).max_connections(max_connections),
        )
        .apply_env(env);

    if let Some(migrator_url) =
        read_secret_or_env(env, "MIGRATOR_DATABASE_URL", "MIGRATOR_DATABASE_URL_FILE")
    {
        database.add_connection(
            "migrator",
            ConnectionConfig::new(migrator_url).max_connections(4),
        );
    }

    database
}
