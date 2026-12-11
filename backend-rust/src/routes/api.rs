use laravel::prelude::*;

use crate::http::handlers::{
    auth, inventory, pos_sales, workshop_settlements, workshop_vouchers,
};

pub fn routes(route: &mut Router) {
    route.get("/auth/me", auth::me);
    route.post("/auth/logout", auth::logout);

    route.get("/inventory/search", inventory::search);

    route.post("/sales/pos", pos_sales::store);
    route.post("/workshop/vouchers", workshop_vouchers::store);
    route.post(
        "/workshop/orders/{work_order_id}/settle",
        workshop_settlements::store,
    );
}
