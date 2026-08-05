import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Phone, Coins, Pencil, Check, X } from "lucide-react";
import GlassCard from "../../../components/common/GlassCard";
import SectionHeader from "../../../components/common/SectionHeader";
import ChartWrapper, { goldLineOptions, donutOptions } from "../../../components/charts/ChartOptions";
import MpinDialog from "../../../components/common/MpinDialog";
import { formatWeight, formatCurrency } from "../../../data/mockData";
import { getBranchStock } from "../../../api/branches";
import { adminEditOpeningStock } from "../../../api/stock";
import { useToast } from "../../../context/ToastContext";

const timelineOptions = {
  ...goldLineOptions,
  xaxis: { ...goldLineOptions.xaxis, categories: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
};
const donutData = { ...donutOptions, labels: ["Gold", "Silver"], colors: ["#d4af37", "#cfcfcf"] };

const EMPTY_SIDE = { weight: 0, quantity: 0, value: 0, categories: [] };

export default function BranchDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [editingKey, setEditingKey] = useState(null); // `${groupId}-${categoryId}` or null
  const [editValues, setEditValues] = useState({ quantity: "", weight: "", remark: "" });
  const [saving, setSaving] = useState(false);
  const [showMpin, setShowMpin] = useState(false);
  const [pendingEdit, setPendingEdit] = useState(null); // { groupId, categoryId } awaiting MPIN

  const loadStock = () =>
    getBranchStock(id)
      .then((result) => setData(result))
      .catch(() => setNotFound(true));

  useEffect(() => {
    let cancelled = false;
    getBranchStock(id)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const startEdit = (groupId, category) => {
    setEditingKey(`${groupId}-${category.category_id}`);
    setEditValues({ quantity: String(category.quantity), weight: String(category.weight), remark: "" });
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditValues({ quantity: "", weight: "", remark: "" });
    setPendingEdit(null);
  };

  // Save is a two-step gate: a remark is mandatory context for the audit
  // trail (see Reports > Opening Stock Edit Log), and MPIN re-authorizes
  // the actual write — same pattern as Closing Stock's save flow.
  const requestSave = (groupId, categoryId) => {
    if (!editValues.remark.trim()) {
      toast("A remark is required before saving this correction", "error");
      return;
    }
    setPendingEdit({ groupId, categoryId });
    setShowMpin(true);
  };

  const completeSave = async () => {
    if (!pendingEdit) return;
    const { groupId, categoryId } = pendingEdit;
    setSaving(true);
    try {
      await adminEditOpeningStock({
        branch: id, group: groupId, category: categoryId,
        quantity: Number(editValues.quantity) || 0, weight: Number(editValues.weight) || 0,
        remark: editValues.remark.trim(),
      });
      toast("Opening stock updated successfully");
      setShowMpin(false);
      cancelEdit();
      await loadStock();
    } catch (err) {
      toast(err.message || "Failed to update opening stock", "error");
      setShowMpin(false);
    } finally {
      setSaving(false);
    }
  };

  if (notFound) {
    return (
      <div className="lux-container">
        <div className="empty-state">Branch not found.</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="lux-container">
        <div className="empty-state">Loading branch…</div>
      </div>
    );
  }

  const branch = data.branch;
  const gold = data.gold || EMPTY_SIDE;
  const silver = data.silver || EMPTY_SIDE;
  const totalWeight = data.total.weight;
  const totalQuantity = data.total.quantity;
  const totalValue = data.total.value;
  const trendSeries = [1, 1.02, 0.99, 1.03, 1.05, 1.02, 1.06].map((mult) =>
    Math.round((totalWeight / 10) * mult * 10) / 10
  );

  return (
    <div className="lux-container">
      {/* Scoped responsive fix for the breakdown table on small screens */}
      <style>{`
        @media (max-width: 768px) {
          .data-table-head {
            display: none;
          }
          .inventory-row {
            display: flex !important;
            flex-direction: column;
            align-items: flex-start !important;
            gap: 6px;
            padding: 0.7rem !important;
          }
          .inventory-row > * {
            width: 100%;
          }
          .inventory-row__value {
            display: flex;
            justify-content: space-between;
            width: 100%;
            font-size: 0.8rem;
          }
          .inventory-row__value[data-label]::before {
            content: attr(data-label);
            color: var(--muted);
            font-size: 0.66rem;
            text-transform: uppercase;
            letter-spacing: 0.05em;
          }
        }
      `}</style>

      <button
        className="btn-lux btn-lux--ghost mb-2"
        onClick={() => navigate("/admin/branches")}
      >
        <ArrowLeft size={15} /> Back to Branches
      </button>

      {/* Single branch container — identity + grouped breakdown */}
      <GlassCard className="mb-3">
        <div className="d-flex justify-content-between align-items-center flex-wrap mb-3" style={{ gap: 8 }}>
          <div>
            <div style={{ fontFamily: "var(--font-heading)", fontSize: "1.1rem", color: "var(--white)" }}>{branch.name}</div>
            <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
              Branch Code: <span style={{ color: "var(--gold)" }}>{branch.code}</span> · {branch.manager_name || "No manager assigned"}
            </div>
          </div>
          <div className="d-flex gap-2 align-items-center" style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
            <Phone size={13} /> {branch.manager_phone || branch.phone || "—"}
          </div>
        </div>

        {[
          { name: "Gold", group: gold },
          { name: "Silver", group: silver },
        ].map(({ name, group }, gi) => (
            <div key={name} style={{ marginBottom: gi === 0 ? "1rem" : 0 }}>
              {/* Group header with totals */}
              <div
                className="metal-row"
                style={{
                  marginBottom: "0.45rem",
                  background: name === "Gold" ? "rgba(212,175,55,0.06)" : "rgba(255,255,255,0.04)",
                  borderColor: name === "Gold" ? "rgba(212,175,55,0.3)" : "var(--card-border)",
                }}
              >
                <div className="metal-row__name">
                  <Coins size={13} color={name === "Gold" ? "var(--gold)" : "var(--secondary)"} /> {name}
                </div>
                <div className="metal-row__stats">
                  <div className="metal-row__stat">
                    <span className="metal-row__stat-label">Weight</span>
                    <span className="metal-row__stat-value">{formatWeight(group.weight)}</span>
                  </div>
                  <div className="metal-row__stat">
                    <span className="metal-row__stat-label">Quantity (Nos)</span>
                    <span className="metal-row__stat-value">{group.quantity}</span>
                  </div>
                  <div className="metal-row__stat">
                    <span className="metal-row__stat-label">Stock Value</span>
                    <span className="metal-row__stat-value" style={{ color: name === "Gold" ? "var(--gold)" : "var(--white)" }}>
                      {formatCurrency(group.value)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Category rows for this group — Opening stock is editable
                  here only: it's the one place an Admin can correct a
                  figure Staff can no longer re-enter once declared. */}
              <div className="data-table-head" style={{ gridTemplateColumns: "1.8fr 1fr 1fr 0.8fr" }}>
                <span>Category</span>
                <span>Quantity</span>
                <span>Weight</span>
                <span>Opening Stock</span>
              </div>
              {group.categories.map((c) => {
                const key = `${group.group_id}-${c.category_id}`;
                const isEditing = editingKey === key;
                return (
                  <div key={c.category}>
                    <div className="inventory-row" style={{ gridTemplateColumns: "1.8fr 1fr 1fr 0.8fr" }}>
                      <div className="inventory-row__value" data-label="Category" style={{ color: "var(--white)" }}>{c.category}</div>
                      {isEditing ? (
                        <>
                          <div className="inventory-row__value" data-label="Quantity">
                            <input
                              className="glass-input"
                              type="number"
                              min="0"
                              value={editValues.quantity}
                              onChange={(e) => setEditValues((v) => ({ ...v, quantity: e.target.value }))}
                              style={{ width: "100%" }}
                            />
                          </div>
                          <div className="inventory-row__value" data-label="Weight">
                            <input
                              className="glass-input"
                              type="number"
                              min="0"
                              step="0.01"
                              value={editValues.weight}
                              onChange={(e) => setEditValues((v) => ({ ...v, weight: e.target.value }))}
                              style={{ width: "100%" }}
                            />
                          </div>
                          <div className="inventory-row__value d-flex gap-2" data-label="Opening Stock">
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: "var(--success, #2ecc71)" }}
                              onClick={() => requestSave(group.group_id, c.category_id)}
                              disabled={saving}
                              aria-label="Save"
                            >
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={cancelEdit}
                              disabled={saving}
                              aria-label="Cancel"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="inventory-row__value" data-label="Quantity">{c.quantity}</div>
                          <div className="inventory-row__value" data-label="Weight">{formatWeight(c.weight)}</div>
                          <div className="inventory-row__value" data-label="Opening Stock">
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => startEdit(group.group_id, c)}
                              aria-label={`Edit opening stock for ${c.category}`}
                              title="Edit opening stock"
                            >
                              <Pencil size={14} color="var(--gold)" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                    {isEditing && (
                      <div style={{ padding: "0 0 0.6rem" }}>
                        <input
                          className="glass-input"
                          type="text"
                          placeholder="Remark for this correction (required)"
                          value={editValues.remark}
                          onChange={(e) => setEditValues((v) => ({ ...v, remark: e.target.value }))}
                          style={{ width: "100%" }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              {group.categories.length === 0 && (
                <div className="empty-state" style={{ padding: "0.75rem" }}>No {name.toLowerCase()} stock recorded yet.</div>
              )}
            </div>
        ))}

        {/* Total — combined Gold + Silver, same layout as the Dashboard's
            Group-wise Stock Summary total row */}
        <div
          className="metal-row"
          style={{
            borderColor: "rgba(212,175,55,0.4)",
            background: "linear-gradient(120deg, rgba(212,175,55,0.12), rgba(212,175,55,0.03))",
          }}
        >
          <div className="metal-row__name" style={{ color: "var(--gold)", fontWeight: 700 }}>
            Total
          </div>
          <div className="metal-row__stats">
            <div className="metal-row__stat">
              <span className="metal-row__stat-label" style={{ color: "rgba(245,230,190,0.8)" }}>Weight</span>
              <span className="metal-row__stat-value" style={{ color: "var(--gold)" }}>{formatWeight(totalWeight)}</span>
            </div>
            <div className="metal-row__stat">
              <span className="metal-row__stat-label" style={{ color: "rgba(245,230,190,0.8)" }}>Quantity (Nos)</span>
              <span className="metal-row__stat-value" style={{ color: "var(--gold)" }}>{totalQuantity}</span>
            </div>
            <div className="metal-row__stat">
              <span className="metal-row__stat-label" style={{ color: "rgba(245,230,190,0.8)" }}>Stock Value</span>
              <span className="metal-row__stat-value" style={{ color: "var(--gold)", fontSize: "0.95rem" }}>
                {formatCurrency(totalValue)}
              </span>
            </div>
          </div>
        </div>
      </GlassCard>

      <MpinDialog
        open={showMpin}
        title="Authorize Opening Stock Correction"
        subtitle="Enter your MPIN to save this correction."
        onClose={() => setShowMpin(false)}
        onSuccess={completeSave}
      />

      {/* Charts — below the stock breakdown */}
      <div className="row g-3">
        <div className="col-lg-8">
          <GlassCard>
            <SectionHeader title="Stock Value Trend" subtitle="This branch, past 7 days" />
            <ChartWrapper
              options={timelineOptions}
              series={[{ name: "Weight (10g units)", data: trendSeries }]}
              type="area"
              height={220}
            />
          </GlassCard>
        </div>
        <div className="col-lg-4">
          <GlassCard>
            <SectionHeader title="Gold vs Silver" subtitle="By net weight" />
            <ChartWrapper options={donutData} series={[gold.weight || 0.01, silver.weight || 0.01]} type="donut" height={220} />
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
