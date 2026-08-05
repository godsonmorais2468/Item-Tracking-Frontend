import { useEffect, useState } from "react";
import { Save, SlidersHorizontal, ArrowUp, ArrowDown } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import SectionHeader from "../../../components/common/SectionHeader";
import Button from "../../../components/buttons/Button";
import MpinDialog from "../../../components/common/MpinDialog";
import FieldDropdown from "../../../components/common/FieldDropdown";
import { formatCurrency } from "../../../data/mockData";
import { listItemGroups, listCategories } from "../../../api/inventory";
import { listAdjustments, createAdjustment } from "../../../api/stock";
import { useToast } from "../../../context/ToastContext";

export default function Adjustments() {
  const toast = useToast();

  const [itemGroups, setItemGroups] = useState([]);
  const [categories, setCategories] = useState([]);
  const [history, setHistory] = useState([]);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(true);

  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));
  const groupOptions = itemGroups.map((g) => ({ value: g.id, label: g.name }));

  const emptyForm = { category: "", group: "", type: "Increase", qty: "", weight: "", reason: "" };
  const [form, setForm] = useState(emptyForm);
  const [showMpin, setShowMpin] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [groupsData, categoriesData, historyData] = await Promise.all([
        listItemGroups(),
        listCategories({ status: "Active" }),
        listAdjustments(),
      ]);
      setItemGroups(groupsData);
      setCategories(categoriesData);
      setHistory(historyData.entries || []);
      setLocked(!!historyData.locked);
    } catch (err) {
      toast(err.message || "Failed to load adjustments", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) {
      toast("Adjustments are locked until tomorrow — closing stock has already been recorded today.", "error");
      return;
    }
    if (!form.category || !form.group) {
      toast("Please select category and group", "error");
      return;
    }
    if (!form.qty || !form.reason.trim()) {
      toast("Quantity and reason are required", "error");
      return;
    }
    setShowMpin(true);
  };

  const completeAdjustment = async () => {
    const sign = form.type === "Increase" ? 1 : -1;
    try {
      await createAdjustment({
        group: Number(form.group),
        category: Number(form.category),
        quantity_delta: Math.abs(Number(form.qty)) * sign,
        weight_delta: Math.abs(Number(form.weight) || 0) * sign,
        reason: form.reason,
      });
      setShowMpin(false);
      setForm(emptyForm);
      toast("Adjustment Recorded Successfully");
      await loadAll();
    } catch (err) {
      toast(err.message || "Failed to record adjustment", "error");
      setShowMpin(false);
    }
  };

  const totalIncreases = history.filter((a) => a.quantity_delta > 0).length;
  const totalDecreases = history.filter((a) => a.quantity_delta < 0).length;
  const netAdjustment = history.reduce((sum, a) => sum + Number(a.value_delta), 0);

  return (
    <div className="lux-container adjustments-page">
      <PageHero
        eyebrow="Inventory"
        title="Adjustments"
        subtitle="Record stock adjustments with authorization"
      />

      <div className="row g-4 mb-4">
        <div className="col-lg-7">
          <GlassCard>
            <SectionHeader title="New Adjustment" subtitle="Record a stock adjustment" action={<SlidersHorizontal size={18} color="var(--gold)" />} />
            {locked && (
              <p style={{ fontSize: "0.82rem", color: "var(--danger)", background: "rgba(231,76,60,0.1)", border: "1px solid rgba(231,76,60,0.3)", borderRadius: 8, padding: "0.6rem 0.9rem", marginBottom: "1rem" }}>
                Closing stock has already been recorded today — Adjustments unlock again tomorrow.
              </p>
            )}
            <fieldset disabled={locked} style={{ border: "none", padding: 0, margin: 0, opacity: locked ? 0.5 : 1 }}>
            <form onSubmit={handleSubmit}>
              <div className="form-grid-2 adj-form-grid mb-3">
                <div>
                  <label className="form-label-lux">Group</label>
                  <FieldDropdown
                    value={form.group}
                    onChange={(v) => setForm({ ...form, group: v })}
                    options={groupOptions}
                    placeholder="Select Group"
                    ariaLabel="Group"
                  />
                </div>
                <div>
                  <label className="form-label-lux">Category</label>
                  <FieldDropdown
                    value={form.category}
                    onChange={(v) => setForm({ ...form, category: v })}
                    options={categoryOptions}
                    placeholder="Select Category"
                    ariaLabel="Category"
                  />
                </div>
              </div>
              <div className="form-grid-2 adj-form-grid mb-3">
                <div>
                  <label className="form-label-lux" htmlFor="adj-type">Adjustment Type</label>
                  <FieldDropdown
                    ariaLabel="Adjustment Type"
                    placeholder="Select Type"
                    value={form.type}
                    onChange={(v) => setForm({ ...form, type: v })}
                    options={[{ value: "Increase", label: "Increase (+)" }, { value: "Decrease", label: "Decrease (-)" }]}
                  />
                </div>
                <div>
                  <label className="form-label-lux" htmlFor="adj-qty">Quantity Change</label>
                  <input id="adj-qty" className="glass-input" type="number" min="0" placeholder="0" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} required />
                </div>
              </div>
              <div className="form-grid-2 adj-form-grid mb-3">
                <div>
                  <label className="form-label-lux" htmlFor="adj-weight">Weight Change (g)</label>
                  <input id="adj-weight" className="glass-input" type="number" min="0" step="0.01" placeholder="0.00" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
                </div>
                <div />
              </div>
              <div className="mb-4">
                <label className="form-label-lux" htmlFor="adj-reason">Reason</label>
                <textarea
                  id="adj-reason"
                  className="glass-input"
                  rows={2}
                  placeholder="Explain the adjustment reason..."
                  style={{ resize: "none" }}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  required
                />
              </div>
              <Button variant="gold" type="submit" icon={<Save size={18} />}>
                Submit Adjustment
              </Button>
            </form>
            </fieldset>
          </GlassCard>
        </div>

        <div className="col-lg-5">
          <GlassCard>
            <SectionHeader title="Adjustment Summary" subtitle="This month" />
            <div className="d-flex flex-column gap-3">
              <div className="glass-row" style={{ flexDirection: "column", alignItems: "flex-start" }}>
                <div className="d-flex align-items-center gap-2">
                  <div className="kpi-card__icon" style={{ width: 36, height: 36, marginBottom: 0 }}>
                    <ArrowUp size={16} color="var(--success)" />
                  </div>
                  <div>
                    <div className="branch-stat__label">Total Increases</div>
                    <div className="font-number" style={{ fontSize: "1.3rem", color: "var(--success)" }}>
                      {totalIncreases}
                    </div>
                  </div>
                </div>
              </div>
              <div className="glass-row" style={{ flexDirection: "column", alignItems: "flex-start" }}>
                <div className="d-flex align-items-center gap-2">
                  <div className="kpi-card__icon" style={{ width: 36, height: 36, marginBottom: 0, background: "rgba(231,76,60,0.12)" }}>
                    <ArrowDown size={16} color="var(--danger)" />
                  </div>
                  <div>
                    <div className="branch-stat__label">Total Decreases</div>
                    <div className="font-number" style={{ fontSize: "1.3rem", color: "var(--danger)" }}>
                      {totalDecreases}
                    </div>
                  </div>
                </div>
              </div>
              <div className="glass-row" style={{ flexDirection: "column", alignItems: "flex-start" }}>
                <div className="d-flex align-items-center gap-2">
                  <div className="kpi-card__icon" style={{ width: 36, height: 36, marginBottom: 0 }}>
                    <SlidersHorizontal size={16} color="var(--gold)" />
                  </div>
                  <div>
                    <div className="branch-stat__label">Net Adjustment</div>
                    <div className="font-number text-gold" style={{ fontSize: "1.3rem" }}>
                      {formatCurrency(netAdjustment)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>

      <GlassCard>
        <SectionHeader title="Adjustment History" subtitle="Recent stock adjustments" />
        <div className="adj-table-wrap">
          <div className="data-table-head adj-grid-cols">
            <span>Group</span>
            <span>Category</span>
            <span>Type</span>
            <span>Qty</span>
            <span>Value</span>
            <span>Reason</span>
            <span>Date</span>
          </div>
          {!loading && history.map((a) => {
            const type = a.quantity_delta >= 0 ? "Increase" : "Decrease";
            return (
              <div
                key={a.id}
                className="inventory-row adj-grid-cols"
              >
                <div className="inventory-row__value" data-label="Group">{a.group_name}</div>
                <div className="inventory-row__name" data-label="Category">{a.category_name}</div>
                <div data-label="Type">
                  <span className={`badge-lux ${type === "Increase" ? "badge-lux--success" : "badge-lux--danger"}`}>
                    {type}
                  </span>
                </div>
                <div className="inventory-row__value" data-label="Qty" style={{ color: a.quantity_delta >= 0 ? "var(--success)" : "var(--danger)" }}>
                  {a.quantity_delta > 0 ? "+" : ""}{a.quantity_delta}
                </div>
                <div className="inventory-row__value" data-label="Value" style={{ color: Number(a.value_delta) >= 0 ? "var(--gold)" : "var(--danger)" }}>
                  {formatCurrency(Math.abs(Number(a.value_delta)))}
                </div>
                <div className="inventory-row__value adj-reason" data-label="Reason">{a.reason}</div>
                <div className="inventory-row__value adj-date" data-label="Date">
                  {new Date(a.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            );
          })}
          {!loading && history.length === 0 && (
            <div className="stock-empty">No adjustments recorded yet.</div>
          )}
        </div>
      </GlassCard>

      <MpinDialog
        open={showMpin}
        title="Authorize Adjustment"
        subtitle="Enter your MPIN to authorize this stock adjustment."
        onClose={() => setShowMpin(false)}
        onSuccess={completeAdjustment}
      />

      <style>{`
        .adjustments-page,
        .adjustments-page * {
          box-sizing: border-box;
        }

        .adj-table-wrap {
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
        }

        .stock-empty {
          padding: 1.25rem 0.5rem;
          opacity: 0.6;
          font-size: 0.85rem;
          text-align: center;
        }

        .adjustments-page .adj-grid-cols {
          display: grid !important;
          grid-template-columns: 1.2fr 1.4fr 1fr 0.8fr 1fr 1.8fr 1.3fr;
          width: 100%;
        }

        .adj-reason {
          font-size: 0.82rem;
        }

        .adj-date {
          font-size: 0.78rem;
          color: var(--muted);
        }

        .custom-select {
          position: relative;
        }

        .custom-select__trigger {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          cursor: pointer;
          text-align: left;
          font-weight: 600;
        }

        .custom-select__trigger.is-open {
          border-color: var(--gold);
        }

        .custom-select__placeholder {
          opacity: 0.5;
          font-weight: 400;
        }

        .custom-select__chevron {
          opacity: 0.7;
          flex-shrink: 0;
          margin-left: 0.5rem;
        }

        .custom-select__panel {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          right: 0;
          z-index: 40;
          background: #14120d;
          border: 1px solid var(--gold-soft, rgba(212,175,55,0.3));
          border-radius: 10px;
          overflow: hidden;
          max-height: 260px;
          overflow-y: auto;
          box-shadow: 0 12px 32px rgba(0,0,0,0.45);
        }

        .custom-select__option {
          padding: 0.6rem 0.9rem;
          font-weight: 600;
          font-size: 0.9rem;
          color: #f2ede3;
          cursor: pointer;
        }

        .custom-select__option:hover {
          background: rgba(255,255,255,0.06);
        }

        .custom-select__option.is-selected {
          background: #2563eb;
          color: #fff;
        }

        .custom-select__empty {
          padding: 0.6rem 0.9rem;
          font-size: 0.85rem;
          opacity: 0.5;
        }

        /* Form fields: stack below 700px, well before the Bootstrap col-lg break */
        @media (max-width: 700px) {
          .adj-form-grid {
            display: flex !important;
            flex-direction: column;
            gap: 0.75rem;
          }
        }

        @media (max-width: 1024px) {
          .adjustments-page .adj-grid-cols {
            grid-template-columns: 1fr 1.3fr 0.9fr 0.6fr 0.9fr 1.5fr 1.1fr !important;
            font-size: 0.88rem;
          }
        }

        @media (max-width: 768px) {
          .adjustments-page .data-table-head {
            display: none !important;
          }

          .adjustments-page .inventory-row.adj-grid-cols {
            display: flex !important;
            flex-direction: column;
            grid-template-columns: none !important;
            gap: 0.6rem;
            padding: 1rem;
            border-radius: 12px;
            margin-bottom: 0.75rem;
            border: 1px solid rgba(255, 255, 255, 0.08);
            width: 100%;
          }

          .adjustments-page .inventory-row > [data-label] {
            display: flex;
            justify-content: space-between;
            align-items: center;
            width: 100%;
            gap: 0.75rem;
          }

          .adjustments-page .inventory-row > [data-label]::before {
            content: attr(data-label);
            font-size: 0.72rem;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            opacity: 0.55;
            font-weight: 600;
            flex-shrink: 0;
          }

          .adjustments-page .inventory-row__name[data-label] {
            font-weight: 600;
          }

          .adj-reason,
          .adj-date {
            text-align: right;
            word-break: break-word;
          }
        }
      `}</style>
    </div>
  );
}
