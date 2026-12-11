use laravel::http::Created;
use laravel::prelude::*;
use laravel::str::Uuid;

use crate::actions::inventory;
use crate::support::auth::require_auth_and_permission;
use crate::support::inventory::{SaleResult, SettleWorkOrderCommand};

pub async fn store(
    Params(work_order_id): Params<Uuid>,
    request: Request,
) -> laravel::Result<Created<SaleResult>> {
    let user = require_auth_and_permission(&request, "workshop.order.settle", true).await?;
    let mut cmd: SettleWorkOrderCommand = request.json()?;
    cmd.work_order_id = work_order_id;
    cmd.actor_user_id = Some(user.user_id);

    let result = inventory::settle_work_order(cmd).await?;

    Ok(Created(result))
}
