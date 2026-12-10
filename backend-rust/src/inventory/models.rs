use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use thiserror::Error;
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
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
            other => Err(InventoryError::InvalidTaxCode(other.to_string())),
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct PosSaleLineInput {
    pub catalog_item_id: Uuid,
    pub description: String,
    pub is_service: bool,
    pub qty: Decimal,
    pub unit_price: Decimal,
    pub tax_affectation: TaxAffectation,
}

#[derive(Debug, Clone, Deserialize)]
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

#[derive(Debug, Clone, Deserialize)]
pub struct IssueVoucherCommand {
    pub branch_id: Uuid,
    pub warehouse_id: Uuid,
    pub work_order_id: Uuid,
    pub work_order_item_id: Uuid,
    pub voucher_number: String,
    pub received_by_name: String,
    pub actor_user_id: Option<Uuid>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct SettleWorkOrderCommand {
    pub branch_id: Uuid,
    pub warehouse_id: Uuid,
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

#[derive(Debug, Error)]
pub enum InventoryError {
    #[error("sale must contain at least one line item")]
    EmptyLines,
    #[error("invalid quantity {0}: must be greater than zero")]
    InvalidQuantity(Decimal),
    #[error("invalid SUNAT tax affectation code: {0}")]
    InvalidTaxCode(String),
    #[error("stock balance not found for catalog_item_id={0}")]
    StockNotFound(Uuid),
    #[error("insufficient available stock for catalog_item_id={item_id}: available={available}, requested={requested}")]
    InsufficientStock {
        item_id: Uuid,
        available: Decimal,
        requested: Decimal,
    },
    #[error("insufficient reserved stock for catalog_item_id={item_id}: reserved={reserved}, requested={requested}")]
    InsufficientReservedStock {
        item_id: Uuid,
        reserved: Decimal,
        requested: Decimal,
    },
    #[error("work order {0} not found or cannot be billed in its current status")]
    WorkOrderNotBillable(Uuid),
    #[error("work order item {0} is not eligible for an immediate voucher")]
    VoucherNotEligible(Uuid),
    #[error("database error: {0}")]
    Database(#[from] sqlx::Error),
}
