import { useEffect, useState } from "react";
import { Coins } from "lucide-react";
import SectionHeader from "../../../components/common/SectionHeader";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import MovementCard from "../../../components/cards/MovementCard";
import ChartWrapper, { goldLineOptions, donutOptions } from "../../../components/charts/ChartOptions";
import { formatCurrency, formatWeight } from "../../../data/mockData";
import { getStaffDashboard } from "../../../api/dashboard";
import { useAuth } from "../../../context/AuthContext";

const timelineOptions = {
  ...goldLineOptions,
  xaxis: { ...goldLineOptions.xaxis, categories: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
};
const donutData = { ...donutOptions, labels: ["Gold", "Silver"], colors: ["#d4af37", "#cfcfcf"] };

const ZERO_SIDE = { weight: 0, quantity: 0, value: 0 };

export default function StaffDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => getStaffDashboard().then((result) => { if (!cancelled) setData(result); });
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
        <PageHero eyebrow={user?.branch || ""} title="Dashboard" subtitle={`Welcome, ${user?.full_name?.split(" ")[0] || "there"}`} />
        <div className="empty-state">Loading dashboard…</div>
      </div>
    );
  }

  if (!data.branch) return <div className="empty-state">No branch assigned.</div>;

  const goldRatePerGram = data.gold_rate_per_gram;
  const silverRate = data.silver_rate_per_gram;
  const gold = data.group_summary.gold;
  const silver = data.group_summary.silver;
  const netStockValue = data.group_summary.total.value;
  const totalNetWeight = data.group_summary.total.weight;
  const totalNetQuantity = data.group_summary.total.quantity;
  const movements = {
    outGold: data.today_outward.gold || ZERO_SIDE,
    outSilver: data.today_outward.silver || ZERO_SIDE,
  };

  return (
    <div className="lux-container">
      <PageHero eyebrow={`${data.branch.name} · ${data.branch.code}`} title="Dashboard" subtitle={`Welcome, ${user?.full_name?.split(" ")[0] || "there"}`} />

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

      {/* Section 3 — Gold / Silver summary + Totals */}
      <GlassCard className="mb-2">
        <SectionHeader title="Metal-wise Stock Summary" />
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
        {movements.outGold?.quantity > 0 && (
          <div className="col-md-6">
            <MovementCard label="Today's Gold Outward" direction="out" data={movements.outGold} />
          </div>
        )}
        {movements.outSilver?.quantity > 0 && (
          <div className="col-md-6">
            <MovementCard label="Today's Silver Outward" direction="out" data={movements.outSilver} />
          </div>
        )}
      </div>

      {/* Compact charts */}
      <div className="row g-3">
        <div className="col-lg-8">
          <GlassCard>
            <SectionHeader title="Inventory Timeline" subtitle="Your branch stock value this week" />
            <ChartWrapper
              options={timelineOptions}
              series={[{ name: "Value (₹L)", data: data.inventory_timeline }]}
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
