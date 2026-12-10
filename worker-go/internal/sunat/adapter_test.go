package sunat

import (
	"strings"
	"testing"
)

func TestBuildUBL21SummaryInjectsAmazoniaLegend(t *testing.T) {
	xml := BuildUBL21Summary(ElectronicDocument{
		DocumentType: "01",
		Series:       "F001",
		Correlative:  42,
		CurrencyCode: "PEN",
		GrandTotal:   "150.00",
		Lines: []DocumentLine{
			{Description: "Aceite 15W40", TaxAffectationCode: "20", IsService: false, LineTotal: "150.00"},
		},
	})

	if !strings.Contains(xml, `languageLocaleID="2001"`) {
		t.Fatalf("expected Amazonia goods legend 2001 in UBL XML, got: %s", xml)
	}
}

func TestZeroizeClearsBuffer(t *testing.T) {
	secret := []byte("super-secret-pfx-bytes")
	Zeroize(secret)
	for i, b := range secret {
		if b != 0 {
			t.Fatalf("byte at index %d was not zeroed", i)
		}
	}
}
