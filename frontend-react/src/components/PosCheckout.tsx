import { useState } from "react";
import { apiFetch, OmniboxItem } from "../api/client";

interface PosLine {
  item: OmniboxItem;
  qty: number;
  taxAffectation: "10" | "20" | "30";
}

interface PosCheckoutProps {
  branchId: string;
  warehouseId: string;
}

const TAX_ENUM_MAP: Record<"10" | "20" | "30", string> = {
  "10": "Gravado10",
  "20": "ExoneradoAmazonia20",
  "30": "Inafecto30",
};

export function PosCheckout({ branchId, warehouseId }: PosCheckoutProps) {
  const [customerDoc, setCustomerDoc] = useState("00000000");
  const [customerName, setCustomerName] = useState("CLIENTES VARIOS");
  const [documentType, setDocumentType] = useState<"03" | "01" | "NV">("03");
  const [lines, setLines] = useState<PosLine[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const addDemoItem = (item: OmniboxItem) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.item.catalog_item_id === item.catalog_item_id);
      if (existing) {
        return prev.map((l) =>
          l.item.catalog_item_id === item.catalog_item_id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [...prev, { item, qty: 1, taxAffectation: item.default_tax_affectation }];
    });
  };

  const totals = lines.reduce(
    (acc, line) => {
      const base = line.qty * Number(line.item.sale_price);
      const igv = line.taxAffectation === "10" ? base * 0.18 : 0;
      return {
        base: acc.base + base,
        igv: acc.igv + igv,
        total: acc.total + base + igv,
      };
    },
    { base: 0, igv: 0, total: 0 }
  );

  const handleCheckout = async () => {
    if (lines.length === 0) return;
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ sale_id: string; grand_total: string }>("/sales/pos", {
        method: "POST",
        body: JSON.stringify({
          branch_id: branchId,
          warehouse_id: warehouseId,
          customer_doc_type: documentType === "01" ? "6" : "1",
          customer_doc_number: customerDoc,
          customer_name: customerName,
          document_type: documentType,
          series: documentType === "01" ? "F001" : documentType === "03" ? "B001" : "NV01",
          correlative: Math.floor(Date.now() / 1000) % 100000,
          idempotency_key: crypto.randomUUID(),
          lines: lines.map((l) => ({
            catalog_item_id: l.item.catalog_item_id,
            description: l.item.name,
            is_service: l.item.item_type === "SERVICE",
            qty: l.qty.toFixed(3),
            unit_price: l.item.sale_price,
            tax_affectation: TAX_ENUM_MAP[l.taxAffectation],
          })),
        }),
      });
      setStatusMsg(`Venta registrada (${res.sale_id}) — Total S/ ${res.grand_total}`);
      setLines([]);
    } catch (err) {
      setStatusMsg(`Error: ${err instanceof Error ? err.message : "No se pudo emitir"}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Punto de Venta Mostrador POS"
      style={{
        marginTop: "1.5rem",
        background: "var(--pm-surface)",
        border: "1px solid var(--pm-border)",
        borderRadius: "10px",
        padding: "1rem",
      }}
    >
      <h2 style={{ margin: "0 0 0.75rem 0", fontSize: "1.1rem" }}>Mostrador POS</h2>

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
        <select
          value={documentType}
          onChange={(e) => setDocumentType(e.target.value as "03" | "01" | "NV")}
          style={{ padding: "0.45rem", borderRadius: "6px", border: "1px solid var(--pm-border)" }}
        >
          <option value="03">Boleta Electrónica (03)</option>
          <option value="01">Factura Electrónica (01)</option>
          <option value="NV">Nota de Venta Interna (NV)</option>
        </select>
        <input
          value={customerDoc}
          onChange={(e) => setCustomerDoc(e.target.value)}
          placeholder="DNI / RUC"
          style={{ padding: "0.45rem", borderRadius: "6px", border: "1px solid var(--pm-border)" }}
        />
        <input
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Nombre / Razón Social"
          style={{
            flex: 1,
            minWidth: "200px",
            padding: "0.45rem",
            borderRadius: "6px",
            border: "1px solid var(--pm-border)",
          }}
        />
      </div>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem", flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() =>
            addDemoItem({
              catalog_item_id: "01940000-0000-7000-8000-000000000401",
              sku: "REP-HILUX-001",
              oem_code: "15600-41010",
              name: "Filtro de Aceite Toyota Hilux 2KD/1KD Original",
              item_type: "PART",
              shelf_location: "A-01-03",
              sale_price: "45.00",
              default_tax_affectation: "10",
              physical_qty: "25.000",
              reserved_qty: "0.000",
              available_qty: "25.000",
            })
          }
          style={{ padding: "0.4rem 0.7rem", cursor: "pointer" }}
        >
          + Filtro Hilux (Gravado 10)
        </button>
        <button
          type="button"
          onClick={() =>
            addDemoItem({
              catalog_item_id: "01940000-0000-7000-8000-000000000402",
              sku: "LUB-15W40-GL",
              oem_code: null,
              name: "Aceite Diésel 15W40 CI-4 a Granel (Galón)",
              item_type: "LUBRICANT_BULK",
              shelf_location: "CIL-02",
              sale_price: "78.00",
              default_tax_affectation: "20",
              physical_qty: "55.000",
              reserved_qty: "0.000",
              available_qty: "55.000",
            })
          }
          style={{ padding: "0.4rem 0.7rem", cursor: "pointer" }}
        >
          + Aceite 15W40 (Amazonía 20)
        </button>
      </div>

      {lines.length > 0 && (
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "0.75rem" }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--pm-border)" }}>
              <th>Ítem</th>
              <th>Cant.</th>
              <th>IGV</th>
              <th>P. Unit</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.item.catalog_item_id} style={{ borderBottom: "1px solid var(--pm-border)" }}>
                <td>{l.item.name}</td>
                <td>{l.qty}</td>
                <td>{l.taxAffectation === "10" ? "Gravado (18%)" : "Exonerado Amazonía (0%)"}</td>
                <td>S/ {l.item.sale_price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <strong>Subtotal:</strong> S/ {totals.base.toFixed(2)} | <strong>IGV:</strong> S/{" "}
          {totals.igv.toFixed(2)} | <strong>Total:</strong> S/ {totals.total.toFixed(2)}
        </div>
        <button
          type="button"
          disabled={submitting || lines.length === 0}
          onClick={handleCheckout}
          style={{
            background: "var(--pm-primary-action)",
            color: "#ffffff",
            border: "none",
            borderRadius: "6px",
            padding: "0.55rem 1.1rem",
            cursor: lines.length === 0 ? "not-allowed" : "pointer",
            opacity: lines.length === 0 ? 0.6 : 1,
          }}
        >
          {submitting ? "Emitiendo..." : "Emitir Comprobante"}
        </button>
      </div>

      {statusMsg && (
        <p style={{ marginTop: "0.75rem", fontSize: "0.9rem", color: "var(--pm-primary-action)" }}>
          {statusMsg}
        </p>
      )}
    </section>
  );
}
