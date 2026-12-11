use laravel::errors::Status;
use laravel::numeric::Decimal;
use laravel::prelude::Enum;
use laravel::str::Uuid;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Enum)]
pub enum TaxAffectation {
    /// 10: Gravado - Operación Onerosa (IGV 18%)
    Gravado10,
    /// 20: Exonerado - Operación Onerosa (Ley de Amazonía - IGV 0%)
    ExoneradoAmazonia20,
    /// 30: Inafecto - Operación Onerosa (IGV 0%)
    Inafecto30,
}

impl TaxAffectation {
    pub fn code(self) -> &'static str {
        match self {
            Self::Gravado10 => "10",
            Self::ExoneradoAmazonia20 => "20",
            Self::Inafecto30 => "30",
        }
    }

    pub fn from_code(code: &str) -> Result<Self, InventoryError> {
        match code {
            "10" => Ok(Self::Gravado10),
            "20" => Ok(Self::ExoneradoAmazonia20),
            "30" => Ok(Self::Inafecto30),
            other => Err(InventoryError::InvalidTaxCode(other.to_owned())),
        }
    }
}

#[laravel::input]
#[derive(Debug, Clone)]
pub struct PosSaleLineInput {
    pub catalog_item_id: Uuid,
    pub description: String,
    pub is_service: bool,
    pub qty: Decimal,
    pub unit_price: Decimal,
    pub tax_affectation: TaxAffectation,
}

#[laravel::input]
#[derive(Debug, Clone)]
pub struct PosSaleCommand {
    pub branch_id: Uuid,
    pub warehouse_id: Uuid,
    pub customer_doc_type: String,
    pub customer_doc_number: String,
    pub customer_name: String,
    pub document_type: String,
    pub series: String,
    pub correlative: i64,
    pub idempotency_key: String,
    pub actor_user_id: Option<Uuid>,
    pub lines: Vec<PosSaleLineInput>,
}

#[laravel::input]
#[derive(Debug, Clone)]
pub struct IssueVoucherCommand {
    pub branch_id: Uuid,
    pub warehouse_id: Uuid,
    pub work_order_id: Uuid,
    pub work_order_item_id: Uuid,
    pub voucher_number: String,
    pub received_by_name: String,
    pub actor_user_id: Option<Uuid>,
}

#[laravel::input]
#[derive(Debug, Clone)]
pub struct SettleWorkOrderCommand {
    pub branch_id: Uuid,
    pub warehouse_id: Uuid,
    #[serde(default)]
    pub work_order_id: Uuid,
    pub document_type: String,
    pub series: String,
    pub correlative: i64,
    pub idempotency_key: String,
    pub actor_user_id: Option<Uuid>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SaleResult {
    pub sale_id: Uuid,
    pub electronic_document_id: Uuid,
    pub outbox_event_id: Uuid,
    pub grand_total: Decimal,
}

#[derive(Debug, Clone, Serialize)]
pub struct VoucherResult {
    pub voucher_id: Uuid,
    pub outbox_event_id: Uuid,
    pub balance_after: Decimal,
}

#[derive(Debug, thiserror::Error, Status)]
pub enum InventoryError {
    #[error("sale must contain at least one line item")]
    #[status(400)]
    EmptyLines,

    #[error("cannot execute POS sale while cash register session is closed")]
    #[status(409)]
    CashSessionClosed,

    #[error("invalid quantity {0}: must be greater than zero")]
    #[status(400)]
    InvalidQuantity(Decimal),

    #[error("invalid SUNAT tax affectation code: {0}")]
    #[status(400)]
    InvalidTaxCode(String),

    #[error("stock balance not found for catalog_item_id={0}")]
    #[status(404)]
    StockNotFound(Uuid),

    #[error("insufficient available stock for catalog_item_id={item_id}: available={available}, requested={requested}")]
    #[status(409)]
    InsufficientStock {
        item_id: Uuid,
        available: Decimal,
        requested: Decimal,
    },

    #[error("insufficient reserved stock for catalog_item_id={item_id}: reserved={reserved}, requested={requested}")]
    #[status(409)]
    InsufficientReservedStock {
        item_id: Uuid,
        reserved: Decimal,
        requested: Decimal,
    },

    #[error("work order {0} not found or cannot be billed in its current status")]
    #[status(404)]
    WorkOrderNotBillable(Uuid),

    #[error("work order item {0} is not eligible for an immediate voucher")]
    #[status(404)]
    VoucherNotEligible(Uuid),

    #[error("database error: {0}")]
    #[status(500)]
    Database(String),
}
