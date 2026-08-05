import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Pencil, Trash2, Save, X, Check, Coins, ChevronRight } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import Button from "../../../components/buttons/Button";
import Modal from "../../../components/common/Modal";
import FieldDropdown from "../../../components/common/FieldDropdown";
import { formatWeight, formatCurrency } from "../../../data/mockData";
import { useToast } from "../../../context/ToastContext";
import { listBranches, updateBranch, deleteBranch as deleteBranchApi } from "../../../api/branches";
import { listUsers } from "../../../api/users";

const emptyForm = { name: "", code: "", manager: "", phone: "" };

export default function Branches() {
  const navigate = useNavigate();
  const toast = useToast();
  const [branches, setBranches] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const refresh = () =>
    Promise.all([listBranches(), listUsers()])
      .then(([b, u]) => {
        setBranches(b);
        setUsers(u);
      })
      .catch(() => toast("Couldn't load branches", "error"))
      .finally(() => setLoading(false));

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startEdit = (b) => {
    setEditingId(b.id);
    setForm({ name: b.name, code: b.code, manager: b.manager ? String(b.manager) : "", phone: b.phone });
  };

  const saveEdit = async () => {
    if (!form.name.trim() || !form.code.trim()) {
      toast("Branch name and code are required", "error");
      return;
    }
    try {
      await updateBranch(editingId, { ...form, manager: form.manager || null });
      setEditingId(null);
      toast("Branch Updated Successfully");
      refresh();
    } catch (err) {
      toast(err.message || "Failed to update branch.", "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteBranchApi(id);
      setConfirmDeleteId(null);
      toast("Branch Deleted Successfully");
      refresh();
    } catch (err) {
      toast(err.message || "Failed to delete branch.", "error");
    }
  };

  return (
    <div className="lux-container">
      <PageHero eyebrow="Network" title="Branches" subtitle="Stock by branch and metal group" />

      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        {loading && <div className="empty-state">Loading branches…</div>}
        {!loading && branches.map((b) => {
          const summary = b.stock_summary || {
            gold: { weight: 0, quantity: 0, value: 0 },
            silver: { weight: 0, quantity: 0, value: 0 },
            total: { weight: 0, quantity: 0, value: 0 },
          };
          return (
          <div
            key={b.id}
            className="glass-card"
            style={{ padding: "0.85rem 1.1rem", cursor: "pointer" }}
            onClick={() => navigate(`/admin/branches/${b.id}`)}
          >
            <div className="d-flex justify-content-between align-items-center" style={{ gap: 10, marginBottom: "0.55rem", flexWrap: "wrap" }}>
              <div>
                <div style={{ fontFamily: "var(--font-heading)", fontSize: "0.98rem", color: "var(--white)" }}>{b.name}</div>
                <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                  Branch Code: <span style={{ color: "var(--gold)" }}>{b.code}</span> · {b.manager_name || "No manager assigned"}
                  {b.manager_phone && <> · {b.manager_phone}</>}
                </div>
              </div>
              <div className="row-action" onClick={(e) => e.stopPropagation()}>
                {confirmDeleteId === b.id ? (
                  <>
                    <button className="icon-btn" style={{ color: "var(--danger)" }} onClick={() => handleDelete(b.id)} aria-label="Confirm delete">
                      <Check size={15} />
                    </button>
                    <button className="icon-btn" onClick={() => setConfirmDeleteId(null)} aria-label="Cancel delete">
                      <X size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <button className="icon-btn" onClick={() => startEdit(b)} aria-label="Edit">
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon-btn"
                      style={{ color: b.in_use ? "var(--muted)" : "var(--danger)", opacity: b.in_use ? 0.5 : 1, cursor: b.in_use ? "not-allowed" : "pointer" }}
                      onClick={() => !b.in_use && setConfirmDeleteId(b.id)}
                      disabled={b.in_use}
                      aria-label="Delete"
                      title={b.in_use ? "Cannot delete: still has staff, stock, or history" : "Delete"}
                    >
                      <Trash2 size={15} />
                    </button>
                    <button className="icon-btn" onClick={() => navigate(`/admin/branches/${b.id}`)} aria-label="View details">
                      <ChevronRight size={15} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Both metal groups inside the SAME branch card */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              {[
                { name: "Gold", data: summary.gold },
                { name: "Silver", data: summary.silver },
              ].map((g) => (
                <div key={g.name} className="metal-row">
                  <div className="metal-row__name">
                    <Coins size={13} color={g.name === "Gold" ? "var(--gold)" : "var(--secondary)"} /> {g.name}
                  </div>
                  <div className="metal-row__stats">
                    <div className="metal-row__stat">
                      <span className="metal-row__stat-label">Weight</span>
                      <span className="metal-row__stat-value">{formatWeight(g.data.weight)}</span>
                    </div>
                    <div className="metal-row__stat">
                      <span className="metal-row__stat-label">Quantity (Nos)</span>
                      <span className="metal-row__stat-value">{g.data.quantity}</span>
                    </div>
                    <div className="metal-row__stat">
                      <span className="metal-row__stat-label">Stock Value</span>
                      <span className="metal-row__stat-value" style={{ color: g.name === "Gold" ? "var(--gold)" : "var(--white)" }}>
                        {formatCurrency(g.data.value)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Total — combined Gold + Silver for this branch */}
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
                    <span className="metal-row__stat-value" style={{ color: "var(--gold)" }}>{formatWeight(summary.total.weight)}</span>
                  </div>
                  <div className="metal-row__stat">
                    <span className="metal-row__stat-label" style={{ color: "rgba(245,230,190,0.8)" }}>Quantity (Nos)</span>
                    <span className="metal-row__stat-value" style={{ color: "var(--gold)" }}>{summary.total.quantity}</span>
                  </div>
                  <div className="metal-row__stat">
                    <span className="metal-row__stat-label" style={{ color: "rgba(245,230,190,0.8)" }}>Stock Value</span>
                    <span className="metal-row__stat-value" style={{ color: "var(--gold)", fontSize: "0.95rem" }}>
                      {formatCurrency(summary.total.value)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          );
        })}
        {!loading && branches.length === 0 && <div className="empty-state">No branches yet.</div>}
      </div>

      {/* Edit branch — centered modal popup */}
      <Modal open={!!editingId} title="Edit Branch" subtitle="Update branch details" onClose={() => setEditingId(null)}>
        <div className="form-grid-2 mb-3">
          <div>
            <label className="form-label-lux" htmlFor="edit-branch-name">Branch Name</label>
            <input id="edit-branch-name" className="glass-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="edit-branch-code">Branch Code</label>
            <input id="edit-branch-code" className="glass-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="edit-branch-manager">Manager</label>
            <FieldDropdown
              ariaLabel="Manager"
              placeholder="No manager assigned"
              value={form.manager}
              onChange={(v) => setForm({ ...form, manager: v })}
              options={[{ value: "", label: "No manager assigned" }, ...users.map((u) => ({ value: String(u.id), label: `${u.full_name} (${u.role})` }))]}
            />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="edit-branch-phone">Phone</label>
            <input id="edit-branch-phone" className="glass-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
        </div>
        <div className="d-flex gap-2 justify-content-end">
          <Button variant="glass" size="sm" icon={<X size={15} />} onClick={() => setEditingId(null)}>Cancel</Button>
          <Button variant="gold" size="sm" icon={<Save size={15} />} onClick={saveEdit}>Save Changes</Button>
        </div>
      </Modal>
    </div>
  );
}
