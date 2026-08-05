import { useEffect, useMemo, useState } from "react";
import { FileText, FileSpreadsheet, Printer, Filter } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import SectionHeader from "../../../components/common/SectionHeader";
import Button from "../../../components/buttons/Button";
import FieldDropdown from "../../../components/common/FieldDropdown";
import MovementCard from "../../../components/cards/MovementCard";
import { sumMovement, formatWeight } from "../../../data/mockData";
import { listBranches } from "../../../api/branches";
import { listItemGroups, listCategories } from "../../../api/inventory";
import { getMovementReport, getOpeningStockEditReport } from "../../../api/reports";
import { useToast } from "../../../context/ToastContext";
import { useAuth } from "../../../context/AuthContext";
import { exportMovementReportPdf, exportMovementReportExcel, PDF_ROW_LIMIT } from "../../../utils/reportExport";

const today = () => new Date().toISOString().slice(0, 10);
const emptyFilters = () => ({ branch: "All", group: "All", category: "All", date_from: today(), date_to: today() });

const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
      })
    : "—";

const normalizeOutward = (entries) =>
  entries.map((e) => ({
    ...e,
    branch: e.branch_name,
    group: e.group_name,
    category: e.category_name,
    quantity: Number(e.quantity),
    weight: Number(e.weight),
    value: Number(e.value),
    time: new Date(e.occurred_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
  }));

// Opening and Closing each keep their own date/time — a row where both
// happened the same day must show both, not just whichever came last.
const normalizeOpeningClosing = (rows) =>
  rows.map((r) => ({
    ...r,
    opening_quantity: r.opening_quantity ?? null,
    opening_weight: r.opening_weight !== null && r.opening_weight !== undefined ? Number(r.opening_weight) : null,
    closing_quantity: r.closing_quantity ?? null,
    closing_weight: r.closing_weight !== null && r.closing_weight !== undefined ? Number(r.closing_weight) : null,
    opening_datetime_display: formatDateTime(r.opening_datetime),
    closing_datetime_display: formatDateTime(r.closing_datetime),
    datetime_export: `Opening: ${formatDateTime(r.opening_datetime)}\nClosing: ${formatDateTime(r.closing_datetime)}`,
  }));

const normalizeEdits = (rows) =>
  rows.map((r) => ({
    ...r,
    previous_opening_weight: r.previous_opening_weight !== null && r.previous_opening_weight !== undefined ? Number(r.previous_opening_weight) : null,
    previous_closing_weight: r.previous_closing_weight !== null && r.previous_closing_weight !== undefined ? Number(r.previous_closing_weight) : null,
    new_opening_weight: r.new_opening_weight !== null && r.new_opening_weight !== undefined ? Number(r.new_opening_weight) : null,
    new_closing_weight: r.new_closing_weight !== null && r.new_closing_weight !== undefined ? Number(r.new_closing_weight) : null,
    datetime_display: formatDateTime(r.datetime),
  }));

export default function Reports() {
  const toast = useToast();
  const { user } = useAuth();
  const [branches, setBranches] = useState([]);
  const [itemGroups, setItemGroups] = useState([]);
  const [categories, setCategories] = useState([]);
  const [draft, setDraft] = useState(emptyFilters);
  const [applied, setApplied] = useState(emptyFilters);
  const [openingClosingRows, setOpeningClosingRows] = useState([]);
  const [outwardEntries, setOutwardEntries] = useState([]);
  const [editRows, setEditRows] = useState([]);
  // Off by default — the Edit Log is a separate audit report, not part of
  // the default movement report; this checkbox is what actually requests it.
  const [includeEdits, setIncludeEdits] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [branchesData, groupsData, categoriesData] = await Promise.all([
          listBranches(),
          listItemGroups(),
          listCategories(),
        ]);
        setBranches(branchesData);
        setItemGroups(groupsData);
        setCategories(categoriesData);
      } catch (err) {
        toast(err.message || "Failed to load filters", "error");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Exclusive modes: with the checkbox on, this is an Opening Stock Edit
  // Log report only — the regular Opening/Closing Summary and Outward
  // don't fetch or show at all, not just "also shown alongside".
  const fetchReport = async (filters) => {
    setLoading(true);
    try {
      if (includeEdits) {
        const editData = await getOpeningStockEditReport(filters);
        const edits = normalizeEdits(editData.edits);
        setOpeningClosingRows([]);
        setOutwardEntries([]);
        setEditRows(edits);
        return { openingClosing: [], outward: [], edits };
      }
      const data = await getMovementReport(filters);
      const openingClosing = normalizeOpeningClosing(data.opening_closing);
      const outward = normalizeOutward(data.outward);
      setOpeningClosingRows(openingClosing);
      setOutwardEntries(outward);
      setEditRows([]);
      return { openingClosing, outward, edits: [] };
    } catch (err) {
      toast(err.message || "Failed to load report", "error");
      return { openingClosing: [], outward: [], edits: [] };
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport(applied);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { outGold, outSilver } = useMemo(() => {
    const byGroup = (entries, group) => sumMovement(entries.filter((e) => e.group === group));
    return {
      outGold: byGroup(outwardEntries, "Gold"),
      outSilver: byGroup(outwardEntries, "Silver"),
    };
  }, [outwardEntries]);

  const handleGenerate = async () => {
    setApplied(draft);
    const { openingClosing, outward, edits } = await fetchReport(draft);
    if (openingClosing.length + outward.length + edits.length === 0) {
      toast("No data to generate report", "error");
    } else {
      toast("Report generated", "info");
    }
  };

  const totalRows = openingClosingRows.length + outwardEntries.length + editRows.length;
  const noData = totalRows === 0;
  const pdfDisabled = noData || totalRows > PDF_ROW_LIMIT;

  const filterLabel = (list, id, fallback) =>
    id === "All" ? "All" : list.find((x) => String(x.id) === String(id))?.name || fallback;

  const buildMeta = (filters) => [
    ["Branch", filterLabel(branches, filters.branch, "All")],
    ["Group", filterLabel(itemGroups, filters.group, "All")],
    ["Category", filterLabel(categories, filters.category, "All")],
    ["Date range", `${filters.date_from} to ${filters.date_to}`],
    ["Generated by", `${user?.full_name || "Admin"} (${user?.role || "Admin"})`],
  ];

  const openingClosingColumns = [
    { key: "branch", label: "Branch", type: "text" },
    { key: "group", label: "Group", type: "text" },
    { key: "category", label: "Category", type: "text" },
    { key: "opening_quantity", label: "Opening Qty", type: "int", summable: true },
    { key: "opening_weight", label: "Opening Weight", type: "weight", summable: true },
    { key: "closing_quantity", label: "Closing Qty", type: "int", summable: true },
    { key: "closing_weight", label: "Closing Weight", type: "weight", summable: true },
    { key: "datetime_export", label: "Date & Time", type: "text" },
    { key: "user", label: "User", type: "text" },
  ];

  const outwardColumns = [
    { key: "branch", label: "Branch", type: "text" },
    { key: "group", label: "Group", type: "text" },
    { key: "category", label: "Category", type: "text" },
    { key: "quantity", label: "Qty", type: "int", summable: true },
    { key: "weight", label: "Weight", type: "weight", summable: true },
    { key: "value", label: "Value (INR)", type: "currency", summable: true },
    { key: "time", label: "Time", type: "text" },
  ];

  const editColumns = [
    { key: "branch", label: "Branch", type: "text" },
    { key: "group", label: "Group", type: "text" },
    { key: "category", label: "Category", type: "text" },
    { key: "previous_opening_quantity", label: "Prev Opening Qty", type: "int" },
    { key: "previous_opening_weight", label: "Prev Opening Weight", type: "weight" },
    { key: "previous_closing_quantity", label: "Prev Closing Qty", type: "int" },
    { key: "previous_closing_weight", label: "Prev Closing Weight", type: "weight" },
    { key: "new_opening_quantity", label: "New Opening Qty", type: "int" },
    { key: "new_opening_weight", label: "New Opening Weight", type: "weight" },
    { key: "new_closing_quantity", label: "New Closing Qty", type: "int" },
    { key: "new_closing_weight", label: "New Closing Weight", type: "weight" },
    { key: "remark", label: "Remark", type: "text" },
    { key: "datetime_display", label: "Date & Time", type: "text" },
    { key: "user", label: "User", type: "text" },
  ];

  // Export/Print always re-fetch against the *current* filter selection
  // (draft) rather than trusting the last "Generate Report" click — so
  // picking a filter and immediately exporting reflects that filter.
  const handleExportPdf = async () => {
    setApplied(draft);
    const { openingClosing, outward, edits } = await fetchReport(draft);
    const total = openingClosing.length + outward.length + edits.length;
    if (total > PDF_ROW_LIMIT) {
      toast(`Report has ${total} rows — too large for PDF. Please use Export Excel instead.`, "error");
      return;
    }
    if (total === 0) {
      toast("No data to export", "error");
      return;
    }
    await exportMovementReportPdf({
      title: includeEdits ? "Opening Stock Edit Log Report" : "Stock Movement Report",
      subtitle: includeEdits
        ? "Admin corrections to Opening stock across the network"
        : "Opening & Closing stock and Outward movements across the network",
      meta: buildMeta(draft),
      sections: includeEdits
        ? [{ heading: "Opening Stock Edit Log", columns: editColumns, rows: edits }]
        : [
            { heading: "Opening / Closing Stock Summary", columns: openingClosingColumns, rows: openingClosing },
            { heading: "Outward", columns: outwardColumns, rows: outward },
          ],
      filename: `luxora-${includeEdits ? "opening-edit-log" : "movement"}-report-${new Date().toISOString().slice(0, 10)}.pdf`,
    });
    toast("PDF report downloaded");
  };

  const handleExportExcel = async () => {
    setApplied(draft);
    const { openingClosing, outward, edits } = await fetchReport(draft);
    if (openingClosing.length + outward.length + edits.length === 0) {
      toast("No data to export", "error");
      return;
    }
    try {
      await exportMovementReportExcel({
        subtitle: includeEdits
          ? "Admin corrections to Opening stock across the network"
          : "Opening & Closing stock and Outward movements across the network",
        meta: buildMeta(draft),
        sheets: includeEdits
          ? [{ name: "Edit Log", heading: "Opening Stock Edit Log", columns: editColumns, rows: edits }]
          : [
              { name: "Opening-Closing", heading: "Opening / Closing Stock Summary", columns: openingClosingColumns, rows: openingClosing },
              { name: "Outward", heading: "Movement Report — Outward", columns: outwardColumns, rows: outward },
            ],
        filename: `luxora-${includeEdits ? "opening-edit-log" : "movement"}-report-${new Date().toISOString().slice(0, 10)}.xlsx`,
      });
      toast("Excel report downloaded");
    } catch (err) {
      toast(err.message || "Failed to generate Excel report", "error");
    }
  };

  const handlePrint = async () => {
    setApplied(draft);
    await fetchReport(draft);
    requestAnimationFrame(() => window.print());
  };

  return (
    <div className="lux-container">
      {/* Scoped responsive fix for the movement tables on small screens */}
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

      <PageHero
        eyebrow="Insights"
        title="Reports"
        subtitle={
          includeEdits
            ? "Admin corrections to Opening stock across the network"
            : "Opening & Closing stock and Outward movements across the network"
        }
      />

      {/* Filter Panel — excluded from Print via .no-print */}
      <GlassCard className="mb-3 no-print">
        <SectionHeader title="Filters" subtitle="Refine report parameters" action={<Filter size={16} color="var(--gold)" />} />
        <div className="filter-panel mb-3">
          <div>
            <label className="form-label-lux" htmlFor="report-filter-branch">Branch</label>
            <FieldDropdown
              ariaLabel="Branch"
              placeholder="All"
              value={draft.branch}
              onChange={(v) => setDraft({ ...draft, branch: v })}
              options={[{ value: "All", label: "All" }, ...branches.map((b) => ({ value: String(b.id), label: b.name }))]}
            />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="report-filter-group">Group</label>
            <FieldDropdown
              ariaLabel="Group"
              placeholder="All"
              value={draft.group}
              onChange={(v) => setDraft({ ...draft, group: v })}
              options={[{ value: "All", label: "All" }, ...itemGroups.map((g) => ({ value: String(g.id), label: g.name }))]}
            />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="report-filter-category">Category</label>
            <FieldDropdown
              ariaLabel="Category"
              placeholder="All"
              value={draft.category}
              onChange={(v) => setDraft({ ...draft, category: v })}
              options={[{ value: "All", label: "All" }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))]}
            />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="report-filter-date-from">Date From</label>
            <input
              id="report-filter-date-from"
              type="date"
              className="glass-input"
              value={draft.date_from}
              max={draft.date_to}
              onChange={(e) => setDraft({ ...draft, date_from: e.target.value })}
            />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="report-filter-date-to">Date To</label>
            <input
              id="report-filter-date-to"
              type="date"
              className="glass-input"
              value={draft.date_to}
              min={draft.date_from}
              max={today()}
              onChange={(e) => setDraft({ ...draft, date_to: e.target.value })}
            />
          </div>
          <div className="d-flex align-items-end">
            <label
              htmlFor="report-filter-include-edits"
              className="d-flex align-items-center gap-2"
              style={{ cursor: "pointer", fontSize: "0.85rem", color: "var(--white)", paddingBottom: "0.55rem" }}
            >
              <input
                id="report-filter-include-edits"
                type="checkbox"
                checked={includeEdits}
                onChange={(e) => setIncludeEdits(e.target.checked)}
              />
              Opening Stock Edit Log
            </label>
          </div>
        </div>
        <div className="d-flex gap-2 flex-wrap align-items-center">
          <Button variant="gold" size="sm" icon={<Filter size={15} />} onClick={handleGenerate}>Generate Report</Button>
          <Button
            variant="glass"
            size="sm"
            icon={<FileText size={15} />}
            onClick={handleExportPdf}
            disabled={pdfDisabled}
            title={noData ? "No data to export" : pdfDisabled ? `${totalRows} rows — too large for PDF, use Excel instead` : undefined}
          >
            Export PDF
          </Button>
          <Button variant="glass" size="sm" icon={<FileSpreadsheet size={15} />} onClick={handleExportExcel} disabled={noData} title={noData ? "No data to export" : undefined}>Export Excel</Button>
          <Button variant="glass" size="sm" icon={<Printer size={15} />} onClick={handlePrint} disabled={noData} title={noData ? "No data to print" : undefined}>Print</Button>
        </div>
        {!noData && pdfDisabled && (
          <p style={{ fontSize: "0.74rem", color: "var(--muted)", marginTop: 8 }}>
            This report has {totalRows} rows — too many for a clean PDF. Use Export Excel for the full data.
          </p>
        )}
      </GlassCard>

      {!loading && (
        <>
          {openingClosingRows.length > 0 && (
            <GlassCard className="mb-3">
              <SectionHeader title="Opening / Closing Stock Summary" subtitle="Group, category, opening & closing figures, and who recorded it" />
              <div className="data-table-head" style={{ gridTemplateColumns: "1.2fr 0.9fr 1.1fr 0.8fr 0.9fr 0.8fr 0.9fr 1.3fr 1.1fr" }}>
                <span>Branch</span>
                <span>Group</span>
                <span>Category</span>
                <span>Opening Qty</span>
                <span>Opening Weight</span>
                <span>Closing Qty</span>
                <span>Closing Weight</span>
                <span>Date & Time</span>
                <span>User</span>
              </div>
              {openingClosingRows.map((r, i) => (
                <div key={i} className="inventory-row" style={{ gridTemplateColumns: "1.2fr 0.9fr 1.1fr 0.8fr 0.9fr 0.8fr 0.9fr 1.3fr 1.1fr" }}>
                  <div className="inventory-row__value" data-label="Branch" style={{ fontSize: "0.8rem" }}>{r.branch}</div>
                  <div className="inventory-row__value" data-label="Group">
                    <span className={`badge-lux ${r.group === "Gold" ? "badge-lux--gold" : "badge-lux--neutral"}`}>{r.group}</span>
                  </div>
                  <div className="inventory-row__value" data-label="Category">{r.category}</div>
                  <div className="inventory-row__value" data-label="Opening Qty">{r.opening_quantity ?? "—"}</div>
                  <div className="inventory-row__value" data-label="Opening Weight">{r.opening_weight !== null ? formatWeight(r.opening_weight) : "—"}</div>
                  <div className="inventory-row__value" data-label="Closing Qty">{r.closing_quantity ?? "—"}</div>
                  <div className="inventory-row__value" data-label="Closing Weight">{r.closing_weight !== null ? formatWeight(r.closing_weight) : "—"}</div>
                  <div className="inventory-row__value" data-label="Date & Time" style={{ color: "var(--muted)", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
                    <span style={{ fontSize: "0.72rem" }}>O: {r.opening_datetime_display}</span>
                    <span style={{ fontSize: "0.72rem" }}>C: {r.closing_datetime_display}</span>
                  </div>
                  <div className="inventory-row__value" data-label="User" style={{ color: "var(--muted)" }}>{r.user}</div>
                </div>
              ))}
            </GlassCard>
          )}

          {editRows.length > 0 && (
            <GlassCard className="mb-3">
              <SectionHeader title="Opening Stock Edit Log" subtitle="Admin corrections to Opening stock — before/after figures, remark, and who made the change" />
              <div className="data-table-head" style={{ gridTemplateColumns: "1fr 0.7fr 0.9fr 0.9fr 0.9fr 0.9fr 1.3fr 1.3fr 1fr" }}>
                <span>Branch</span>
                <span>Group</span>
                <span>Category</span>
                <span>Prev Opening</span>
                <span>New Opening</span>
                <span>Prev/New Closing</span>
                <span>Remark</span>
                <span>Date & Time</span>
                <span>User</span>
              </div>
              {editRows.map((r, i) => (
                <div key={i} className="inventory-row" style={{ gridTemplateColumns: "1fr 0.7fr 0.9fr 0.9fr 0.9fr 0.9fr 1.3fr 1.3fr 1fr" }}>
                  <div className="inventory-row__value" data-label="Branch" style={{ fontSize: "0.8rem" }}>{r.branch}</div>
                  <div className="inventory-row__value" data-label="Group">
                    <span className={`badge-lux ${r.group === "Gold" ? "badge-lux--gold" : "badge-lux--neutral"}`}>{r.group}</span>
                  </div>
                  <div className="inventory-row__value" data-label="Category">{r.category}</div>
                  <div className="inventory-row__value" data-label="Prev Opening">
                    {r.previous_opening_quantity ?? "—"} / {r.previous_opening_weight !== null ? formatWeight(r.previous_opening_weight) : "—"}
                  </div>
                  <div className="inventory-row__value" data-label="New Opening" style={{ color: "var(--gold)" }}>
                    {r.new_opening_quantity ?? "—"} / {r.new_opening_weight !== null ? formatWeight(r.new_opening_weight) : "—"}
                  </div>
                  <div className="inventory-row__value" data-label="Prev/New Closing">
                    {r.previous_closing_quantity ?? "—"} / {r.new_closing_quantity ?? "—"}
                  </div>
                  <div className="inventory-row__value" data-label="Remark" style={{ fontSize: "0.8rem" }}>{r.remark}</div>
                  <div className="inventory-row__value" data-label="Date & Time" style={{ color: "var(--muted)", fontSize: "0.78rem" }}>{r.datetime_display}</div>
                  <div className="inventory-row__value" data-label="User" style={{ color: "var(--muted)" }}>{r.user}</div>
                </div>
              ))}
            </GlassCard>
          )}

          {/* Today's Outward — split by metal (only shown when data exists) */}
          <div className="row g-2 mb-3">
            {outGold.quantity > 0 && (
              <div className="col-md-6">
                <MovementCard label="Gold Outward" direction="out" data={outGold} />
              </div>
            )}
            {outSilver.quantity > 0 && (
              <div className="col-md-6">
                <MovementCard label="Silver Outward" direction="out" data={outSilver} />
              </div>
            )}
          </div>

          {outwardEntries.length > 0 && (
            <GlassCard>
              <SectionHeader title="Outward — Gold & Silver" subtitle="Line-item movements" />
              <div className="data-table-head" style={{ gridTemplateColumns: "1.6fr 1fr 1fr 1fr 1fr 0.8fr" }}>
                <span>Branch</span>
                <span>Group</span>
                <span>Category</span>
                <span>Qty</span>
                <span>Weight</span>
                <span>Time</span>
              </div>
              {outwardEntries.map((e) => (
                <div key={e.id} className="inventory-row" style={{ gridTemplateColumns: "1.6fr 1fr 1fr 1fr 1fr 0.8fr" }}>
                  <div className="inventory-row__value" data-label="Branch" style={{ fontSize: "0.8rem" }}>{e.branch}</div>
                  <div className="inventory-row__value" data-label="Group">
                    <span className={`badge-lux ${e.group === "Gold" ? "badge-lux--gold" : "badge-lux--neutral"}`}>{e.group}</span>
                  </div>
                  <div className="inventory-row__value" data-label="Category">{e.category}</div>
                  <div className="inventory-row__value" data-label="Qty">{e.quantity}</div>
                  <div className="inventory-row__value" data-label="Weight">{formatWeight(e.weight)}</div>
                  <div className="inventory-row__value" data-label="Time" style={{ color: "var(--muted)" }}>{e.time}</div>
                </div>
              ))}
            </GlassCard>
          )}
        </>
      )}
    </div>
  );
}
