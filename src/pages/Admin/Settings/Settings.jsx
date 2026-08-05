import { useEffect, useState } from "react";
import { Plus, Trash2, ShieldCheck, Building2 } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import Button from "../../../components/buttons/Button";
import { useToast } from "../../../context/ToastContext";
import { listBranches, listAllowedIPs, createAllowedIP, deleteAllowedIP } from "../../../api/branches";

export default function Settings() {
  const toast = useToast();
  const [branches, setBranches] = useState([]);
  const [ips, setIps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({}); // { [branchId]: { ip, label } }

  const refresh = () =>
    Promise.all([listBranches(), listAllowedIPs()])
      .then(([b, i]) => {
        setBranches(b);
        setIps(i);
      })
      .catch(() => toast("Couldn't load settings", "error"))
      .finally(() => setLoading(false));

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setDraft = (branchId, field, value) =>
    setDrafts((prev) => ({ ...prev, [branchId]: { ...prev[branchId], [field]: value } }));

  const handleAdd = async (branchId) => {
    const draft = drafts[branchId] || {};
    const ip = (draft.ip || "").trim();
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
      toast("Enter a valid IPv4 address (e.g. 192.168.1.10)", "error");
      return;
    }
    try {
      const created = await createAllowedIP({ branch: branchId, ip_address: ip, label: (draft.label || "").trim() });
      setIps((prev) => [...prev, created]);
      setDraft(branchId, "ip", "");
      setDraft(branchId, "label", "");
      toast("IP address added");
    } catch (err) {
      toast(err.message || "Failed to add IP address.", "error");
    }
  };

  const handleRemove = async (id) => {
    try {
      await deleteAllowedIP(id);
      setIps((prev) => prev.filter((i) => i.id !== id));
      toast("IP address removed");
    } catch (err) {
      toast(err.message || "Failed to remove IP address.", "error");
    }
  };

  return (
    <div className="lux-container settings-page">
      <PageHero
        eyebrow="Access Control"
        title="Settings"
        subtitle="Restrict Local-accessibility staff logins to trusted IPs, per branch"
      />

      {loading && <div className="empty-state">Loading settings…</div>}

      {!loading && branches.map((b) => {
        const branchIps = ips.filter((i) => i.branch === b.id);
        const draft = drafts[b.id] || { ip: "", label: "" };
        return (
          <GlassCard key={b.id} className="mb-3">
            <div className="d-flex align-items-center gap-2 mb-3">
              <Building2 size={16} color="var(--gold)" />
              <div>
                <div style={{ fontFamily: "var(--font-heading)", fontSize: "1rem" }}>{b.name}</div>
                <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>{b.code}</div>
              </div>
            </div>

            {branchIps.length === 0 ? (
              <div className="settings-no-ips">
                <ShieldCheck size={14} color="var(--muted)" />
                No IPs configured — Local-accessibility staff here can sign in from any network.
              </div>
            ) : (
              <div className="settings-ip-list">
                {branchIps.map((i) => (
                  <span key={i.id} className="settings-ip-chip">
                    {i.ip_address}
                    {i.label && <span className="settings-ip-chip__label"> · {i.label}</span>}
                    <button
                      type="button"
                      className="settings-ip-chip__remove"
                      onClick={() => handleRemove(i.id)}
                      aria-label={`Remove ${i.ip_address}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="settings-add-row">
              <input
                className="glass-input"
                placeholder="192.168.1.10"
                aria-label="IP address"
                value={draft.ip}
                onChange={(e) => setDraft(b.id, "ip", e.target.value)}
              />
              <input
                className="glass-input"
                placeholder="Label (optional)"
                aria-label="Label"
                value={draft.label}
                onChange={(e) => setDraft(b.id, "label", e.target.value)}
              />
              <Button variant="gold" size="sm" icon={<Plus size={14} />} onClick={() => handleAdd(b.id)}>
                Add
              </Button>
            </div>
          </GlassCard>
        );
      })}

      {!loading && branches.length === 0 && <div className="empty-state">No branches yet.</div>}

      <style>{`
        .settings-no-ips {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.82rem;
          color: var(--muted);
          margin-bottom: 1rem;
        }

        .settings-ip-list {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 1rem;
        }

        .settings-ip-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 10px;
          border-radius: 999px;
          background: rgba(212,175,55,0.1);
          border: 1px solid var(--gold-soft, rgba(212,175,55,0.3));
          font-size: 0.8rem;
          font-weight: 600;
        }

        .settings-ip-chip__label {
          font-weight: 400;
          opacity: 0.7;
        }

        .settings-ip-chip__remove {
          display: inline-flex;
          align-items: center;
          background: none;
          border: none;
          color: var(--danger);
          cursor: pointer;
          padding: 2px;
        }

        .settings-add-row {
          display: grid;
          grid-template-columns: 1fr 1fr auto;
          gap: 0.6rem;
          align-items: center;
        }

        @media (max-width: 700px) {
          .settings-add-row {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
