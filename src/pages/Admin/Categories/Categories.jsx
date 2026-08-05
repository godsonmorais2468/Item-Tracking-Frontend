import { useEffect, useState } from "react";
import { Plus, Tags, Pencil, Trash2, Save, X, Check } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import Button from "../../../components/buttons/Button";
import Modal from "../../../components/common/Modal";
import { useToast } from "../../../context/ToastContext";
import { useHighlightFromQuery } from "../../../hooks/useHighlightFromQuery";
import { listCategories, createCategory, updateCategory, deleteCategory } from "../../../api/inventory";

const emptyForm = { name: "" };

export default function Categories() {
  const toast = useToast();
  useHighlightFromQuery();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [statusChangeTarget, setStatusChangeTarget] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const refresh = () =>
    listCategories()
      .then(setCategories)
      .catch(() => toast("Couldn't load categories", "error"))
      .finally(() => setLoading(false));

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditingId(c.id);
    setForm({ name: c.name });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast("Category name is required", "error");
      return;
    }
    try {
      if (editingId) {
        await updateCategory(editingId, form);
        toast("Category Updated Successfully");
      } else {
        await createCategory(form);
        toast("Category Added Successfully");
      }
      setModalOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      refresh();
    } catch (err) {
      toast(err.message || "Failed to save category.", "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteCategory(id);
      setConfirmDeleteId(null);
      toast("Category Deleted Successfully");
      refresh();
    } catch (err) {
      toast(err.message || "Failed to delete category.", "error");
    }
  };

  // Status change requires confirmation before it takes effect.
  const requestStatusChange = (c) => {
    setStatusChangeTarget(c);
  };

  const confirmStatusChange = async () => {
    if (!statusChangeTarget) return;
    const next = statusChangeTarget.status === "Active" ? "Inactive" : "Active";
    try {
      await updateCategory(statusChangeTarget.id, { status: next });
      toast(`Status updated to ${next}`);
      setStatusChangeTarget(null);
      refresh();
    } catch (err) {
      toast(err.message || "Failed to update status.", "error");
    }
  };

  return (
    <div className="lux-container">
      {/* Scoped responsive fix for the data table on small screens */}
      <style>{`
        @media (max-width: 768px) {
          .data-table-head {
            display: none;
          }
          .inventory-row {
            display: flex !important;
            flex-direction: column;
            align-items: flex-start !important;
            gap: 8px;
            padding: 0.8rem !important;
          }
          .inventory-row > * {
            width: 100%;
          }
          .inventory-row__value {
            display: flex;
            justify-content: space-between;
            width: 100%;
            font-size: 0.82rem;
          }
          .inventory-row__value[data-label]::before {
            content: attr(data-label);
            color: var(--muted);
            font-size: 0.68rem;
            text-transform: uppercase;
            letter-spacing: 0.05em;
          }
          .row-action {
            justify-content: flex-start;
            gap: 8px;
          }
        }
      `}</style>

      <PageHero
        eyebrow="Catalogue"
        title="Categories"
        subtitle="Jewellery categories used across the inventory"
      >
        <Button variant="gold" size="sm" icon={<Plus size={16} />} onClick={openAdd}>
          Add Category
        </Button>
      </PageHero>

      <GlassCard>
        <div className="data-table-head" style={{ gridTemplateColumns: "2fr 1fr 1fr" }}>
          <span>Category Name</span>
          <span>Status</span>
          <span>Actions</span>
        </div>
        {loading && <div className="empty-state">Loading categories…</div>}
        {!loading && categories.map((c) => (
          <div
            key={c.id}
            id={`row-${c.id}`}
            className="inventory-row"
            style={{ gridTemplateColumns: "2fr 1fr 1fr" }}
          >
            <div className="inventory-row__group">
              <div className="kpi-card__icon" style={{ width: 28, height: 28, margin: 0 }}>
                <Tags size={14} strokeWidth={1.5} />
              </div>
              <div className="inventory-row__name">{c.name}</div>
            </div>
            <div className="inventory-row__value" data-label="Status">
              <button
                onClick={() => requestStatusChange(c)}
                title="Click to change status"
                style={{
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "5px 14px",
                  borderRadius: 999,
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  letterSpacing: "0.03em",
                  border: `1px solid ${c.status === "Active" ? "var(--success)" : "var(--danger)"}`,
                  background: c.status === "Active" ? "rgba(46, 204, 113, 0.12)" : "rgba(231, 76, 60, 0.12)",
                  color: c.status === "Active" ? "var(--success)" : "var(--danger)",
                }}
              >
                {c.status}
              </button>
            </div>
            <div className="row-action">
              {confirmDeleteId === c.id ? (
                <>
                  <button className="icon-btn" style={{ color: "var(--danger)" }} onClick={() => handleDelete(c.id)} aria-label="Confirm delete">
                    <Check size={15} />
                  </button>
                  <button className="icon-btn" onClick={() => setConfirmDeleteId(null)} aria-label="Cancel delete">
                    <X size={15} />
                  </button>
                </>
              ) : (
                <>
                  <button className="icon-btn" onClick={() => openEdit(c)} aria-label="Edit">
                    <Pencil size={15} />
                  </button>
                  <button
                    className="icon-btn"
                    style={{ color: c.in_use ? "var(--muted)" : "var(--danger)", opacity: c.in_use ? 0.5 : 1, cursor: c.in_use ? "not-allowed" : "pointer" }}
                    onClick={() => !c.in_use && setConfirmDeleteId(c.id)}
                    disabled={c.in_use}
                    aria-label="Delete"
                    title={c.in_use ? "Cannot delete: still in use" : "Delete"}
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
        {!loading && categories.length === 0 && <div className="empty-state">No categories yet.</div>}
      </GlassCard>

      {/* Add / Edit — centered modal popup */}
      <Modal
        open={modalOpen}
        title={editingId ? "Edit Category" : "New Category"}
        subtitle={editingId ? "Update category name" : "Create a new jewellery category"}
        onClose={() => setModalOpen(false)}
        width={400}
      >
        <div className="mb-3">
          <label className="form-label-lux" htmlFor="category-name">Category Name</label>
          <input id="category-name" className="glass-input" placeholder="e.g. Ring" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="d-flex gap-2 justify-content-end">
          <Button variant="glass" size="sm" icon={<X size={15} />} onClick={() => setModalOpen(false)}>Cancel</Button>
          <Button variant="gold" size="sm" icon={<Save size={15} />} onClick={handleSave}>{editingId ? "Save Changes" : "Add Category"}</Button>
        </div>
      </Modal>

      {/* Status change — confirmation modal popup */}
      <Modal
        open={!!statusChangeTarget}
        title="Change Status"
        subtitle="Please confirm this action"
        onClose={() => setStatusChangeTarget(null)}
        width={380}
      >
        <p style={{ color: "var(--muted)", fontSize: "0.85rem", marginBottom: "1.25rem" }}>
          {statusChangeTarget && (
            <>
              Are you sure you want to change <strong style={{ color: "var(--white)" }}>{statusChangeTarget.name}</strong> from{" "}
              <strong style={{ color: statusChangeTarget.status === "Inactive" ? "var(--danger)" : "var(--success)" }}>
                {statusChangeTarget.status}
              </strong>{" "}
              to{" "}
              <strong style={{ color: statusChangeTarget.status === "Active" ? "var(--danger)" : "var(--success)" }}>
                {statusChangeTarget.status === "Active" ? "Inactive" : "Active"}
              </strong>
              ?
            </>
          )}
        </p>
        <div className="d-flex gap-2 justify-content-end">
          <Button variant="glass" size="sm" icon={<X size={15} />} onClick={() => setStatusChangeTarget(null)}>Cancel</Button>
          <Button variant="gold" size="sm" icon={<Check size={15} />} onClick={confirmStatusChange}>Confirm</Button>
        </div>
      </Modal>
    </div>
  );
}
