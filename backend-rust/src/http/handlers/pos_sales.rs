use laravel::http::Created;
use laravel::prelude::*;

use crate::actions::inventory;
use crate::support::auth::require_auth_and_permission;
use crate::support::inventory::{PosSaleCommand, SaleResult};

pub async fn store(request: Request) -> laravel::Result<Created<SaleResult>> {
    let user = require_auth_and_permission(&request, "pos.sell", true).await?;
    let mut cmd: PosSaleCommand = request.json()?;
    cmd.actor_user_id = Some(user.user_id);

    let result = inventory::execute_pos_sale(cmd).await?;

    Ok(Created(result))
}
