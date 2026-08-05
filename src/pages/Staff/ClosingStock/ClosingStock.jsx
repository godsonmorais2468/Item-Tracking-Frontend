import { useEffect, useState } from "react";
import { Save, PackageCheck, Plus, X, Gem, Lock } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import SectionHeader from "../../../components/common/SectionHeader";
import Button from "../../../components/buttons/Button";
import MpinDialog from "../../../components/common/MpinDialog";
import FieldDropdown from "../../../components/common/FieldDropdown";
import { listItemGroups } from "../../../api/inventory";
import { getClosingStock, saveClosingStock, getPendingStockCategories } from "../../../api/stock";
import { formatWeight } from "../../../data/mockData";
import { useToast } from "../../../context/ToastContext";
import { useAuth } from "../../../context/AuthContext";

export default function ClosingStock() {
  const toast = useToast();
  const { user } = useAuth();

  const [itemGroups, setItemGroups] = useState([]);
  const [pendingCategories, setPendingCategories] = useState([]);
  const [showMpin, setShowMpin] = useState(false);
  const [savedEntries, setSavedEntries] = useState([]);
  const [openingDone, setOpeningDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showEntryRow, setShowEntryRow] = useState(false);
  const [entries, setEntries] = useState([]);

  const [draftGroup, setDraftGroup] = useState("");
  // Per-category qty/weight typed directly into the pending-categories list:
  // { [categoryId]: { qty, weight } }.
  const [rowValues, setRowValues] = useState({});

  const dateStr = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const branchName = user?.branch || "your branch";

  const groupOptions = itemGroups.map((g) => ({ value: g.id, label: g.name }));

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [groupsData, closingData] = await Promise.all([listItemGroups(), getClosingStock()]);
        setItemGroups(groupsData);
        setSavedEntries(closingData.entries);
        setOpeningDone(closingData.opening_done);
      } catch (err) {
        toast(err.message || "Failed to load closing stock", "error");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rows start empty — Staff must type the actual counted closing figures,
  // not confirm a prefilled current-stock number (that looked like the
  // answer was already filled in and caused mistaken saves).
  const fetchPendingCategories = async (groupId) => {
    if (!groupId) {
      setPendingCategories([]);
      return;
    }
    try {
      const data = await getPendingStockCategories("Closing", groupId);
      // Categories already drafted this session (added but not yet saved,
      // panel since closed and reopened for the same group) must not
      // reappear — the server doesn't know about them until Save is clicked.
      const draftedIds = new Set(entries.filter((e) => e.group === groupId).map((e) => e.category));
      const remaining = data.filter((c) => !draftedIds.has(c.id));
      setPendingCategories(remaining);
    } catch (err) {
      toast(err.message || "Failed to load categories for this group", "error");
    }
  };

  const handleGroupChange = (groupId) => {
    setDraftGroup(groupId);
    setRowValues({});
    fetchPendingCategories(groupId);
  };

  const setRowValue = (categoryId, field, value) => {
    setRowValues((prev) => ({ ...prev, [categoryId]: { ...prev[categoryId], [field]: value } }));
  };

  const resetDraft = () => {
    setDraftGroup("");
    setRowValues({});
    setPendingCategories([]);
  };

  // Adds every listed category that has both qty & weight typed straight
  // into its row — no separate category picker, Staff fills the list
  // that's already scoped to the chosen group.
  const handleAddEntries = () => {
    const filled = pendingCategories.filter((c) => {
      const row = rowValues[c.id];
      return row?.qty !== undefined && row?.qty !== "" && row?.weight !== undefined && row?.weight !== "";
    });
    if (filled.length === 0) {
      toast("Enter quantity & weight for at least one category");
      return;
    }
    const group = itemGroups.find((g) => g.id === draftGroup);
    setEntries((prev) => [
      ...prev,
      ...filled.map((c, i) => ({
        id: `${Date.now()}-${prev.length + i}`,
        category: c.id,
        categoryName: c.name,
        group: draftGroup,
        groupName: group?.name,
        qty: rowValues[c.id].qty,
        weight: rowValues[c.id].weight,
      })),
    ]);
    // Entry list hides after Add — reopening (even for the same group)
    // starts fresh and re-fetches, which now also excludes what was just
    // drafted here (see fetchPendingCategories).
    resetDraft();
    setShowEntryRow(false);
  };

  const completeSave = async () => {
    try {
      const payload = entries.map((e) => ({
        group: e.group,
        category: e.category,
        quantity: Number(e.qty),
        weight: Number(e.weight),
      }));
      const result = await saveClosingStock(payload);
      setSavedEntries((prev) => [...result, ...prev]);
      setEntries([]);
      setShowMpin(false);
      toast("Closing Stock Saved Successfully");
    } catch (err) {
      toast(err.message || "Failed to save closing stock", "error");
      setShowMpin(false);
    }
  };

  const displayEntries = [
    ...savedEntries.map((a) => ({
      id: a.id, category: a.category_name, group: a.group_name, qty: a.quantity_absolute, weight: a.weight_absolute, pending: false,
    })),
    ...entries.map((e) => ({ id: e.id, category: e.categoryName, group: e.groupName, qty: e.qty, weight: e.weight, pending: true })),
  ];

  return (
    <div className="lux-container closing-stock-page">
      <PageHero
        eyebrow="Inventory"
        title="Closing Stock"
        subtitle="Record the closing stock for today"
      />

      <GlassCard>
        <SectionHeader
          title="Closing Stock Items"
          subtitle={`${dateStr} · ${branchName} — MPIN is asked once, on save`}
          action={<PackageCheck size={16} color="var(--gold)" />}
        />

        {!loading && !openingDone ? (
          <div className="closing-locked">
            <div className="closing-locked__icon">
              <Lock size={18} color="var(--gold)" strokeWidth={1.5} />
            </div>
            <div className="closing-locked__text">Opening Stock must be completed before Closing Stock.</div>
          </div>
        ) : (
          <>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <Button
                variant="gold"
                size="sm"
                icon={<Plus size={15} />}
                onClick={() => setShowEntryRow((v) => !v)}
              >
                Add
              </Button>
            </div>

            {showEntryRow && (
              <div className="stock-entry-panel">
                <FieldDropdown
                  value={draftGroup}
                  onChange={handleGroupChange}
                  options={groupOptions}
                  placeholder="Select Group"
                />

                {draftGroup && (
                  <div className="stock-entry-categories">
                    {pendingCategories.length === 0 ? (
                      <div className="stock-empty">All opened categories for this group are already closed today.</div>
                    ) : (
                      <>
                        <div className="stock-entry-category-row stock-entry-category-row--head">
                          <span>Category</span>
                          <span>Quantity (Nos)</span>
                          <span>Weight (g)</span>
                        </div>
                        {pendingCategories.map((c) => (
                          <div key={c.id} className="stock-entry-category-row">
                            <span className="stock-entry-category-name">{c.name}</span>
                            <input
                              className="glass-input"
                              type="number"
                              min="0"
                              placeholder="Quantity (Nos)"
                              value={rowValues[c.id]?.qty ?? ""}
                              onChange={(e) => setRowValue(c.id, "qty", e.target.value)}
                            />
                            <input
                              className="glass-input"
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Weight (g)"
                              value={rowValues[c.id]?.weight ?? ""}
                              onChange={(e) => setRowValue(c.id, "weight", e.target.value)}
                            />
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}

                <div className="d-flex gap-2 mt-2">
                  <Button variant="gold" size="sm" onClick={handleAddEntries} disabled={!draftGroup || pendingCategories.length === 0}>
                    Add
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<X size={14} />}
                    onClick={() => {
                      resetDraft();
                      setShowEntryRow(false);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            <div className="stock-table-wrap">
              {displayEntries.length > 0 && (
                <div className="data-table-head stock-grid-cols">
                  <span>Category</span>
                  <span>Group</span>
                  <span>Quantity</span>
                  <span>Weight (g)</span>
                </div>
              )}
              {displayEntries.map((entry) => (
                <div key={entry.id} className="inventory-row stock-grid-cols stock-row-readonly">
                  <div className="inventory-row__group" data-label="Category">
                    <div
                      className="inventory-row__thumb"
                      style={{ display: "flex", alignItems: "center", justifyContent: "center", background: "var(--gold-soft)" }}
                    >
                      <Gem size={15} color="var(--gold)" strokeWidth={1.5} />
                    </div>
                    <div className="inventory-row__name">
                      {entry.category}
                      {entry.pending && <span className="pending-tag"> · pending save</span>}
                    </div>
                  </div>
                  <div className="inventory-row__value" data-label="Group">{entry.group}</div>
                  <div className="inventory-row__value" data-label="Quantity">{entry.qty}</div>
                  <div className="inventory-row__value text-gold" data-label="Weight (g)">{formatWeight(Number(entry.weight))}</div>
                </div>
              ))}
              {displayEntries.length === 0 && !showEntryRow && !loading && (
                <div className="stock-empty">No items added yet. Click "+ Add" to begin.</div>
              )}
            </div>

            <div className="d-flex gap-2 mt-3 closing-actions align-items-center">
              <Button
                variant="gold"
                size="sm"
                icon={<Save size={15} />}
                onClick={() => setShowMpin(true)}
                disabled={entries.length === 0}
              >
                Save Closing Stock
              </Button>
              {savedEntries.length > 0 && (
                <span className="badge-lux badge-lux--success">{savedEntries.length} saved today</span>
              )}
            </div>
          </>
        )}
      </GlassCard>

      <MpinDialog
        open={showMpin}
        title="Authorize Closing Stock"
        subtitle="Enter your MPIN to save today's closing stock."
        onClose={() => setShowMpin(false)}
        onSuccess={completeSave}
      />

      <style>{`
        .stock-table-wrap {
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
        }

        .pending-tag {
          opacity: 0.6;
          font-size: 0.75rem;
          font-weight: 500;
        }

        .closing-locked {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 1.5rem;
          border: 1px dashed var(--gold-soft, rgba(212,175,55,0.35));
          border-radius: 10px;
        }

        .closing-locked__icon {
          width: 34px;
          height: 34px;
          flex-shrink: 0;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--gold-soft);
        }

        .closing-locked__text {
          font-size: 0.9rem;
          font-weight: 600;
          opacity: 0.9;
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

        .custom-select__trigger.is-disabled,
        .custom-select__trigger:disabled {
          opacity: 0.5;
          cursor: not-allowed;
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

        .stock-entry-panel {
          margin-bottom: 1rem;
          padding: 0.75rem;
          border: 1px solid var(--gold-soft, rgba(212,175,55,0.25));
          border-radius: 10px;
        }

        .stock-entry-categories {
          margin-top: 0.75rem;
        }

        .stock-entry-category-row {
          display: grid;
          grid-template-columns: 1.6fr 1fr 1fr;
          gap: 0.6rem;
          align-items: center;
          padding: 0.4rem 0;
        }

        .stock-entry-category-row--head {
          padding-bottom: 0.5rem;
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          opacity: 0.6;
          font-weight: 600;
        }

        .stock-entry-category-name {
          font-weight: 600;
          font-size: 0.9rem;
        }

        .stock-empty {
          padding: 1.25rem 0.5rem;
          opacity: 0.6;
          font-size: 0.85rem;
          text-align: center;
        }

        .stock-row-readonly {
          opacity: 0.95;
        }

        .closing-stock-page .stock-grid-cols {
          display: grid !important;
          grid-template-columns: 2fr 1.4fr 1fr 1fr;
          width: 100%;
        }

        @media (max-width: 1024px) {
          .closing-stock-page .stock-grid-cols {
            grid-template-columns: 1.8fr 1.2fr 0.8fr 0.8fr !important;
            font-size: 0.85rem;
          }
        }

        @media (max-width: 768px) {
          .stock-entry-category-row {
            grid-template-columns: 1fr;
            gap: 0.35rem;
            padding-bottom: 0.75rem;
            border-bottom: 1px solid var(--gold-soft, rgba(212,175,55,0.15));
            margin-bottom: 0.5rem;
          }

          .stock-entry-category-row--head {
            display: none;
          }

          .closing-stock-page .data-table-head {
            display: none !important;
          }

          .closing-stock-page .inventory-row.stock-grid-cols {
            display: flex !important;
            flex-direction: column;
            grid-template-columns: none !important;
            gap: 0.45rem;
            padding: 0.75rem;
            margin-bottom: 0.5rem;
            width: 100%;
          }

          .closing-stock-page .inventory-row__group {
            display: flex;
            align-items: center;
            gap: 0.6rem;
            width: 100%;
          }

          .closing-stock-page .inventory-row > [data-label] {
            display: flex;
            justify-content: space-between;
            align-items: center;
            width: 100%;
          }

          .closing-stock-page .inventory-row > [data-label]::before {
            content: attr(data-label);
            font-size: 0.66rem;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            opacity: 0.55;
            font-weight: 600;
            flex-shrink: 0;
            margin-right: 0.75rem;
          }

          .closing-stock-page .inventory-row__group[data-label]::before {
            display: none;
          }

          .closing-actions {
            flex-wrap: wrap;
          }
        }
      `}</style>
    </div>
  );
}
