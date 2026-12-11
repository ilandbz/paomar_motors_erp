use laravel::http::Created;
use laravel::prelude::*;

use crate::actions::inventory;
use crate::support::auth::require_auth_and_permission;
use crate::support::inventory::{IssueVoucherCommand, VoucherResult};

pub async fn store(request: Request) -> laravel::Result<Created<VoucherResult>> {
    let user = require_auth_and_permission(&request, "workshop.voucher.issue", true).await?;
    let mut cmd: IssueVoucherCommand = request.json()?;
    cmd.actor_user_id = Some(user.user_id);

    let result = inventory::issue_workshop_voucher(cmd).await?;

    Ok(Created(result))
}
