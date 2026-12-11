use app::actions::inventory::tax::{
    compute_line_tax, default_igv_rate, round_half_up_2, DocumentTotals,
};
use app::support::inventory::TaxAffectation;
use laravel::numeric::Decimal;

#[laravel::test]
fn gravado_10_applies_18_percent_igv() {
    let qty: Decimal = "2.500".parse().unwrap();
    let price: Decimal = "40.00".parse().unwrap();
    let igv_rate = default_igv_rate();

    let line = compute_line_tax(&qty, &price, TaxAffectation::Gravado10, &igv_rate);

    assert_eq!(line.taxable_base, "100.00".parse::<Decimal>().unwrap());
    assert_eq!(line.igv_amount, "18.00".parse::<Decimal>().unwrap());
    assert_eq!(line.line_total, "118.00".parse::<Decimal>().unwrap());
}

#[laravel::test]
fn exonerado_amazonia_20_applies_zero_igv() {
    let qty: Decimal = "3.000".parse().unwrap();
    let price: Decimal = "50.00".parse().unwrap();
    let igv_rate = default_igv_rate();

    let line = compute_line_tax(
        &qty,
        &price,
        TaxAffectation::ExoneradoAmazonia20,
        &igv_rate,
    );

    assert_eq!(line.taxable_base, "150.00".parse::<Decimal>().unwrap());
    assert_eq!(line.igv_amount, "0.00".parse::<Decimal>().unwrap());
    assert_eq!(line.line_total, "150.00".parse::<Decimal>().unwrap());
}

#[laravel::test]
fn sunat_rounding_uses_half_up_not_bankers() {
    assert_eq!(
        round_half_up_2(&"10.005".parse::<Decimal>().unwrap()),
        "10.01".parse::<Decimal>().unwrap()
    );
    assert_eq!(
        round_half_up_2(&"10.025".parse::<Decimal>().unwrap()),
        "10.03".parse::<Decimal>().unwrap()
    );
    assert_eq!(
        round_half_up_2(&"10.004".parse::<Decimal>().unwrap()),
        "10.00".parse::<Decimal>().unwrap()
    );
}

#[laravel::test]
fn mixed_gravado_and_amazonia_totals_accumulate_separately() {
    let igv_rate = default_igv_rate();
    let mut totals = DocumentTotals::default();

    let gravado = compute_line_tax(
        &"1.000".parse().unwrap(),
        &"100.00".parse().unwrap(),
        TaxAffectation::Gravado10,
        &igv_rate,
    );
    let amazonia = compute_line_tax(
        &"2.000".parse().unwrap(),
        &"50.00".parse().unwrap(),
        TaxAffectation::ExoneradoAmazonia20,
        &igv_rate,
    );

    totals.accumulate(TaxAffectation::Gravado10, &gravado);
    totals.accumulate(TaxAffectation::ExoneradoAmazonia20, &amazonia);

    assert_eq!(totals.subtotal_gravado, "100.00".parse::<Decimal>().unwrap());
    assert_eq!(totals.subtotal_exonerado, "100.00".parse::<Decimal>().unwrap());
    assert_eq!(totals.igv_total, "18.00".parse::<Decimal>().unwrap());
    assert_eq!(totals.grand_total, "218.00".parse::<Decimal>().unwrap());
}
