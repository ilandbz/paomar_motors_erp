use laravel::numeric::Decimal;

use crate::support::inventory::TaxAffectation;

pub fn default_igv_rate() -> Decimal {
    "0.18".parse().expect("valid IGV rate literal")
}

pub fn zero_decimal() -> Decimal {
    Decimal::from(0)
}

/// Exact Half-Up (MidpointAwayFromZero) rounding to 2 decimal places required by SUNAT Peru.
pub fn round_half_up_2(value: &Decimal) -> Decimal {
    let plain = value.to_string();
    if plain.contains(['e', 'E']) {
        return value.round(2).with_scale(2);
    }

    let (is_negative, unsigned) = match plain.strip_prefix('-') {
        Some(rest) => (true, rest),
        None => (false, plain.as_str()),
    };

    let (int_part, frac_part) = match unsigned.split_once('.') {
        Some(parts) => parts,
        None => return value.with_scale(2),
    };

    if frac_part.len() <= 2 {
        return value.with_scale(2);
    }

    let kept = &frac_part[..2];
    let round_digit = frac_part.as_bytes()[2];
    let sign = if is_negative { "-" } else { "" };
    let truncated: Decimal = format!("{sign}{int_part}.{kept}")
        .parse()
        .expect("valid truncated decimal");

    if round_digit >= b'5' {
        let step: Decimal = "0.01".parse().expect("valid step");
        if is_negative {
            (&truncated - &step).with_scale(2)
        } else {
            (&truncated + &step).with_scale(2)
        }
    } else {
        truncated.with_scale(2)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LineTaxBreakdown {
    pub taxable_base: Decimal,
    pub igv_rate: Decimal,
    pub igv_amount: Decimal,
    pub line_total: Decimal,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DocumentTotals {
    pub subtotal_gravado: Decimal,
    pub subtotal_exonerado: Decimal,
    pub subtotal_inafecto: Decimal,
    pub igv_total: Decimal,
    pub grand_total: Decimal,
}

impl Default for DocumentTotals {
    fn default() -> Self {
        Self {
            subtotal_gravado: zero_decimal().with_scale(2),
            subtotal_exonerado: zero_decimal().with_scale(2),
            subtotal_inafecto: zero_decimal().with_scale(2),
            igv_total: zero_decimal().with_scale(2),
            grand_total: zero_decimal().with_scale(2),
        }
    }
}

/// Computes exact SUNAT line totals rounded to 2 decimal places (Half-Up).
/// `unit_price` is treated as tax-exclusive base price per unit.
pub fn compute_line_tax(
    qty: &Decimal,
    unit_price: &Decimal,
    affectation: TaxAffectation,
    igv_rate: &Decimal,
) -> LineTaxBreakdown {
    let base = round_half_up_2(&(qty * unit_price));

    let (applied_rate, igv_amount) = match affectation {
        TaxAffectation::Gravado10 => {
            let igv = round_half_up_2(&(&base * igv_rate));
            (igv_rate.clone(), igv)
        }
        TaxAffectation::ExoneradoAmazonia20 | TaxAffectation::Inafecto30 => {
            (zero_decimal(), zero_decimal().with_scale(2))
        }
    };

    let line_total = (&base + &igv_amount).with_scale(2);

    LineTaxBreakdown {
        taxable_base: base,
        igv_rate: applied_rate,
        igv_amount,
        line_total,
    }
}

impl DocumentTotals {
    pub fn accumulate(&mut self, affectation: TaxAffectation, line: &LineTaxBreakdown) {
        match affectation {
            TaxAffectation::Gravado10 => {
                self.subtotal_gravado = (&self.subtotal_gravado + &line.taxable_base).with_scale(2);
            }
            TaxAffectation::ExoneradoAmazonia20 => {
                self.subtotal_exonerado =
                    (&self.subtotal_exonerado + &line.taxable_base).with_scale(2);
            }
            TaxAffectation::Inafecto30 => {
                self.subtotal_inafecto =
                    (&self.subtotal_inafecto + &line.taxable_base).with_scale(2);
            }
        }

        self.igv_total = (&self.igv_total + &line.igv_amount).with_scale(2);
        self.grand_total = (&self.grand_total + &line.line_total).with_scale(2);
    }
}
