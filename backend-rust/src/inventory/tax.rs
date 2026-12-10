use rust_decimal::Decimal;
use rust_decimal::RoundingStrategy;

use crate::inventory::models::TaxAffectation;

/// Default Peru IGV rate (18%).
pub const DEFAULT_IGV_RATE: Decimal = Decimal::from_parts(18, 0, 0, false, 2);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct LineTaxBreakdown {
    pub taxable_base: Decimal,
    pub igv_rate: Decimal,
    pub igv_amount: Decimal,
    pub line_total: Decimal,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct DocumentTotals {
    pub subtotal_gravado: Decimal,
    pub subtotal_exonerado: Decimal,
    pub subtotal_inafecto: Decimal,
    pub igv_total: Decimal,
    pub grand_total: Decimal,
}

/// Computes exact SUNAT line totals rounded to 2 decimal places (Half-Up).
/// `unit_price` is treated as tax-exclusive base price per unit.
pub fn compute_line_tax(
    qty: Decimal,
    unit_price: Decimal,
    affectation: TaxAffectation,
    igv_rate: Decimal,
) -> LineTaxBreakdown {
    let base = (qty * unit_price).round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero);

    let (applied_rate, igv_amount) = match affectation {
        TaxAffectation::Gravado10 => {
            let igv = (base * igv_rate)
                .round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero);
            (igv_rate, igv)
        }
        TaxAffectation::ExoneradoAmazonia20 | TaxAffectation::Inafecto30 => {
            (Decimal::ZERO, Decimal::ZERO)
        }
    };

    LineTaxBreakdown {
        taxable_base: base,
        igv_rate: applied_rate,
        igv_amount,
        line_total: base + igv_amount,
    }
}

impl DocumentTotals {
    pub fn accumulate(&mut self, affectation: TaxAffectation, line: LineTaxBreakdown) {
        match affectation {
            TaxAffectation::Gravado10 => self.subtotal_gravado += line.taxable_base,
            TaxAffectation::ExoneradoAmazonia20 => self.subtotal_exonerado += line.taxable_base,
            TaxAffectation::Inafecto30 => self.subtotal_inafecto += line.taxable_base,
        }
        self.igv_total += line.igv_amount;
        self.grand_total += line.line_total;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::str::FromStr;

    #[test]
    fn gravado_10_applies_18_percent_igv() {
        let qty = Decimal::from_str("2.500").unwrap();
        let price = Decimal::from_str("40.00").unwrap();
        let line = compute_line_tax(qty, price, TaxAffectation::Gravado10, DEFAULT_IGV_RATE);

        assert_eq!(line.taxable_base, Decimal::from_str("100.00").unwrap());
        assert_eq!(line.igv_amount, Decimal::from_str("18.00").unwrap());
        assert_eq!(line.line_total, Decimal::from_str("118.00").unwrap());
    }

    #[test]
    fn exonerado_amazonia_20_applies_zero_igv() {
        let qty = Decimal::from_str("3.000").unwrap();
        let price = Decimal::from_str("50.00").unwrap();
        let line = compute_line_tax(
            qty,
            price,
            TaxAffectation::ExoneradoAmazonia20,
            DEFAULT_IGV_RATE,
        );

        assert_eq!(line.taxable_base, Decimal::from_str("150.00").unwrap());
        assert_eq!(line.igv_amount, Decimal::ZERO);
        assert_eq!(line.line_total, Decimal::from_str("150.00").unwrap());
    }
}
