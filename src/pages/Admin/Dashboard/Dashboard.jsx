import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Coins, ArrowRight } from "lucide-react";
import SectionHeader from "../../../components/common/SectionHeader";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import Button from "../../../components/buttons/Button";
import MovementCard from "../../../components/cards/MovementCard";
import ChartWrapper, { goldLineOptions, donutOptions } from "../../../components/charts/ChartOptions";
import { formatCurrency, formatWeight } from "../../../data/mockData";
import { getAdminDashboard } from "../../../api/dashboard";
import { useAuth } from "../../../context/AuthContext";

const timelineOptions = {
  ...goldLineOptions,
  chart: { ...goldLineOptions.chart, id: "timeline" },
  xaxis: {
    ...goldLineOptions.xaxis,
    categories: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
};

const donutData = { ...donutOptions, labels: ["Gold", "Silver"], colors: ["#d4af37", "#cfcfcf"] };

const ZERO_SIDE = { weight: 0, quantity: 0, value: 0 };

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const greeting = `${["Good Morning", "Good Afternoon", "Good Evening"][Math.min(2, Math.floor(new Date().getHours() / 8))]}, ${user?.full_name?.split(" ")[0] || "there"}`;

  useEffect(() => {
    let cancelled = false;
    const load = () => getAdminDashboard().then((result) => { if (!cancelled) setData(result); });
    load();
    // Re-poll so the Gold/Silver rate (and everything else on this card)
    // picks up the backend's scheduled live-rate sync without a manual reload.
    const interval = setInterval(load, 60000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  if (!data) {
    return (
      <div className="lux-container">
        <PageHero eyebrow="Command Overview" title="Dashboard" subtitle={greeting} />
        <div className="empty-state">Loading dashboard…</div>
      </div>
    );
  }

  const goldRatePerGram = data.gold_rate_per_gram;
  const silverRate = data.silver_rate_per_gram;
  const gold = data.group_summary.gold;
  const silver = data.group_summary.silver;
  const netStockValue = data.group_summary.total.value;
  const totalNetWeight = data.group_summary.total.weight;
  const totalNetQuantity = data.group_summary.total.quantity;
  const outwardGold = data.today_outward.gold || ZERO_SIDE;
  const outwardSilver = data.today_outward.silver || ZERO_SIDE;
  const branchOpeningClosing = data.branch_opening_closing || [];

  return (
    <div className="lux-container">
      <PageHero eyebrow="Command Overview" title="Dashboard" subtitle={greeting} />

      {/* Section 1 — Current Rate (compact) */}
      <div
        className="glass-panel rate-bar fade-in-up"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: "0.75rem",
          padding: "0.75rem 1.1rem",
          marginBottom: "0.75rem",
          border: "1px solid rgba(212,175,55,0.4)",
          background: "linear-gradient(120deg, rgba(212,175,55,0.14), rgba(212,175,55,0.03))",
        }}
      >
        <div className="rate-bar__group">
          <div className="rate-bar__item">
            <div
              title="Live international spot rate (metals.dev), converted to INR/gram — not the local jewellers' association quoted rate."
              style={{ fontSize: "0.64rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)" }}
            >
              Gold Rate (Live Spot)
            </div>
            <div style={{ fontSize: "1.15rem", fontWeight: 700, color: "var(--gold)" }}>
              ₹{Math.round(goldRatePerGram).toLocaleString()} / gram
            </div>
          </div>
          <div className="rate-bar__item">
            <div
              title="Live international spot rate (metals.dev), converted to INR/gram — not the local jewellers' association quoted rate."
              style={{ fontSize: "0.64rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)" }}
            >
              Silver Rate (Live Spot)
            </div>
            <div style={{ fontSize: "1.15rem", fontWeight: 700, color: "var(--white)" }}>
              ₹{silverRate.toLocaleString()} / gram
            </div>
          </div>
        </div>
      </div>

      {/* Section 2 — Net Stock Value (compact) */}
      <GlassCard className="mb-2">
        <SectionHeader title="Net Stock Value" subtitle="Combined valuation across all branches" />
        <div className="stat-strip">
          <div className="stat-chip">
            <span className="stat-chip__label">Gold</span>
            <span className="stat-chip__value text-gold">{formatCurrency(gold.value)}</span>
          </div>
          <div className="stat-chip">
            <span className="stat-chip__label">Silver</span>
            <span className="stat-chip__value">{formatCurrency(silver.value)}</span>
          </div>
          <div className="stat-chip" style={{ borderColor: "rgba(212,175,55,0.35)", background: "rgba(212,175,55,0.05)" }}>
            <span className="stat-chip__label">Total</span>
            <span className="stat-chip__value text-gold">{formatCurrency(netStockValue)}</span>
          </div>
        </div>
      </GlassCard>

      {/* Section 3 — Gold / Silver summary + Total Net Weight */}
      <GlassCard className="mb-2">
        <SectionHeader title="Group -wise Stock Summary" />
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <div className="metal-row">
            <div className="metal-row__name">
              <Coins size={14} color="var(--gold)" /> Gold
            </div>
            <div className="metal-row__stats">
              <div className="metal-row__stat">
                <span className="metal-row__stat-label">Weight</span>
                <span className="metal-row__stat-value">{formatWeight(gold.weight)}</span>
              </div>
              <div className="metal-row__stat">
                <span className="metal-row__stat-label">Quantity (Nos)</span>
                <span className="metal-row__stat-value">{gold.quantity}</span>
              </div>
              <div className="metal-row__stat">
                <span className="metal-row__stat-label">Stock Value</span>
                <span className="metal-row__stat-value" style={{ color: "var(--gold)" }}>{formatCurrency(gold.value)}</span>
              </div>
            </div>
          </div>

          <div className="metal-row">
            <div className="metal-row__name">
              <Coins size={14} color="var(--secondary)" /> Silver
            </div>
            <div className="metal-row__stats">
              <div className="metal-row__stat">
                <span className="metal-row__stat-label">Weight</span>
                <span className="metal-row__stat-value">{formatWeight(silver.weight)}</span>
              </div>
              <div className="metal-row__stat">
                <span className="metal-row__stat-label">Quantity (Nos)</span>
                <span className="metal-row__stat-value">{silver.quantity}</span>
              </div>
              <div className="metal-row__stat">
                <span className="metal-row__stat-label">Stock Value</span>
                <span className="metal-row__stat-value">{formatCurrency(silver.value)}</span>
              </div>
            </div>
          </div>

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
                <span className="metal-row__stat-value" style={{ color: "var(--gold)" }}>
                  {formatWeight(totalNetWeight)}
                </span>
              </div>
              <div className="metal-row__stat">
                <span className="metal-row__stat-label" style={{ color: "rgba(245,230,190,0.8)" }}>Quantity (Nos)</span>
                <span className="metal-row__stat-value" style={{ color: "var(--gold)" }}>
                  {totalNetQuantity}
                </span>
              </div>
              <div className="metal-row__stat">
                <span className="metal-row__stat-label" style={{ color: "rgba(245,230,190,0.8)" }}>Stock Value</span>
                <span className="metal-row__stat-value" style={{ color: "var(--gold)", fontSize: "0.95rem" }}>
                  {formatCurrency(netStockValue)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Section 4 — Today's Outward, split by metal (only shown when data exists) */}
      <div className="row g-2 mb-2">
        {outwardGold.quantity > 0 && (
          <div className="col-md-6">
            <MovementCard label="Today's Gold Outward" direction="out" data={outwardGold} />
          </div>
        )}
        {outwardSilver.quantity > 0 && (
          <div className="col-md-6">
            <MovementCard label="Today's Silver Outward" direction="out" data={outwardSilver} />
          </div>
        )}
      </div>

      {/* Section 4b — Branch-wise Opening/Closing Stock (today) */}
      {branchOpeningClosing.length > 0 && (
        <GlassCard className="mb-2">
          <SectionHeader title="Branch-wise Opening & Closing Stock" subtitle="Today, summed across every group/category" />
          <div className="data-table-head" style={{ gridTemplateColumns: "1.6fr 1fr 1fr 1fr 1fr 0.9fr" }}>
            <span>Branch</span>
            <span>Opening Qty</span>
            <span>Opening Weight</span>
            <span>Closing Qty</span>
            <span>Closing Weight</span>
            <span>Status</span>
          </div>
          {branchOpeningClosing.map((row) => (
            <div key={row.branch} className="inventory-row" style={{ gridTemplateColumns: "1.6fr 1fr 1fr 1fr 1fr 0.9fr" }}>
              <div className="inventory-row__value" data-label="Branch" style={{ color: "var(--white)" }}>{row.branch}</div>
              <div className="inventory-row__value" data-label="Opening Qty">{row.opening_quantity}</div>
              <div className="inventory-row__value" data-label="Opening Weight">{formatWeight(row.opening_weight)}</div>
              <div className="inventory-row__value" data-label="Closing Qty">{row.closing_quantity}</div>
              <div className="inventory-row__value" data-label="Closing Weight">{formatWeight(row.closing_weight)}</div>
              <div className="inventory-row__value" data-label="Status">
                <span className={`badge-lux ${row.closed ? "badge-lux--success" : "badge-lux--neutral"}`}>
                  {row.closed ? "Closed" : "Pending"}
                </span>
              </div>
            </div>
          ))}
        </GlassCard>
      )}

      {/* Section 5 — Show Branch-wise Details (right-aligned) */}
      <div className="d-flex justify-content-end mb-3">
        <Button variant="glass" size="sm" icon={<ArrowRight size={15} />} onClick={() => navigate("/admin/branches")}>
          Show Branch-wise Details
        </Button>
      </div>

      {/* Graphs — placed below Show Branch-wise Details, per spec */}
      <div className="row g-3">
        <div className="col-lg-8">
          <GlassCard>
            <SectionHeader title="Inventory Timeline" subtitle="Stock value movement across the week" />
            <ChartWrapper
              options={timelineOptions}
              series={[{ name: "Stock Value (₹L)", data: data.inventory_timeline }]}
              type="area"
              height={220}
            />
          </GlassCard>
        </div>
        <div className="col-lg-4">
          <GlassCard>
            <SectionHeader title="Gold vs Silver" subtitle="By net weight" />
            <ChartWrapper options={donutData} series={[gold.weight, silver.weight]} type="donut" height={220} />
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
