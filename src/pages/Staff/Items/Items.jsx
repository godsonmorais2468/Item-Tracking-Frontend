import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Plus, Pencil, Trash2, Gem, Check, X, Save } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import Button from "../../../components/buttons/Button";
import Modal from "../../../components/common/Modal";
import FieldDropdown from "../../../components/common/FieldDropdown";
import { formatCurrency, formatWeight } from "../../../data/mockData";
import { listItemGroups, listCategories } from "../../../api/inventory";
import { listItems, createItem, updateItem, deleteItem } from "../../../api/items";
import { useToast } from "../../../context/ToastContext";
import { useAuth } from "../../../context/AuthContext";

const statusBadge = (status) => {
  const map = {
    "In Stock": "badge-lux--success",
    Reserved: "badge-lux--warning",
    Sold: "badge-lux--danger",
  };
  return map[status] || "badge-lux--neutral";
};

export default function StaffItems() {
  const toast = useToast();
  const { user } = useAuth();
  const location = useLocation();

  const [items, setItems] = useState([]);
  const [itemGroups, setItemGroups] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const emptyForm = { name: "", group: "", category: "", quantity: 1, weight: "", purity: "22K", status: "In Stock" };

  // Arriving from the top-bar search (Navbar's SearchBar picks a result and
  // links here with ?q=<code>) prefills this page's own search box.
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get("q") || "");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [itemsData, groupsData, categoriesData] = await Promise.all([
        listItems(),
        listItemGroups(),
        listCategories({ status: "Active" }),
      ]);
      setItems(itemsData);
      setItemGroups(groupsData);
      setCategories(categoriesData);
    } catch (err) {
      toast(err.message || "Failed to load items", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = items.filter(
    (i) =>
      i.name.toLowerCase().includes(query.toLowerCase()) ||
      i.code.toLowerCase().includes(query.toLowerCase()) ||
      i.category_name.toLowerCase().includes(query.toLowerCase())
  );

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      group: item.group,
      category: item.category,
      quantity: item.quantity ?? 1,
      weight: item.weight,
      purity: item.purity,
      status: item.status,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.weight || !form.group || !form.category) {
      toast("Item name, group, category, and weight are required", "error");
      return;
    }
    const payload = {
      name: form.name,
      group: Number(form.group),
      category: Number(form.category),
      quantity: Math.max(1, Number(form.quantity) || 1),
      weight: Number(form.weight),
      purity: form.purity,
      status: form.status,
    };
    setSaving(true);
    try {
      if (editingId) {
        await updateItem(editingId, payload);
        toast("Item Updated Successfully");
      } else {
        await createItem(payload);
        toast("Item Added Successfully");
      }
      setModalOpen(false);
      setEditingId(null);
      await loadAll();
    } catch (err) {
      toast(err.message || "Failed to save item", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteItem(id);
      setConfirmDeleteId(null);
      toast("Item Deleted Successfully");
      await loadAll();
    } catch (err) {
      toast(err.message || "Failed to delete item", "error");
    }
  };

  return (
    <div className="lux-container items-page">
      <PageHero
        eyebrow="Inventory"
        title="Items"
        subtitle={`Jewellery pieces at ${user?.branch || "your branch"}`}
      >
        <Button variant="gold" size="sm" icon={<Plus size={16} />} onClick={openAdd}>
          Add Item
        </Button>
      </PageHero>

      <GlassCard className="mb-3">
        <input
          className="glass-input items-search-input"
          placeholder="Search by name, code, or category..."
          aria-label="Search items by name, code, or category"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </GlassCard>

      <GlassCard>
        <div className="items-table-wrap">
          <div className="data-table-head items-grid-cols">
            <span>Item</span>
            <span>Qty</span>
            <span>Weight</span>
            <span>Purity</span>
            <span>Value</span>
            <span>Status</span>
            <span>Actions</span>
          </div>

          {!loading && filtered.map((item) => (
            <div
              key={item.id}
              className="inventory-row items-grid-cols"
            >
              <div className="inventory-row__group" data-label="Item">
                <div className="inventory-row__thumb" style={{ display: "flex", alignItems: "center", justifyContent: "center", background: "var(--gold-soft)" }}>
                  <Gem size={15} color="var(--gold)" strokeWidth={1.5} />
                </div>
                <div>
                  <div className="inventory-row__name">{item.name}</div>
                  <div className="inventory-row__sub">{item.group_name} · {item.category_name} · {item.code}</div>
                </div>
              </div>

              <div className="inventory-row__value" data-label="Qty">{item.quantity ?? 1}</div>
              <div className="inventory-row__value" data-label="Weight">{formatWeight(Number(item.weight))}</div>
              <div className="inventory-row__value" data-label="Purity">{item.purity}</div>
              <div className="inventory-row__value text-gold" data-label="Value">{formatCurrency(Number(item.value))}</div>

              <div data-label="Status">
                <span className={`badge-lux ${statusBadge(item.status)}`}>{item.status}</span>
              </div>

              <div className="row-action" data-label="Actions">
                {confirmDeleteId === item.id ? (
                  <>
                    <button className="icon-btn" style={{ color: "var(--danger)" }} onClick={() => handleDelete(item.id)} aria-label="Confirm delete">
                      <Check size={15} />
                    </button>
                    <button className="icon-btn" onClick={() => setConfirmDeleteId(null)} aria-label="Cancel delete">
                      <X size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <button className="icon-btn" onClick={() => openEdit(item)} aria-label="Edit">
                      <Pencil size={15} />
                    </button>
                    <button className="icon-btn" style={{ color: "var(--danger)" }} onClick={() => setConfirmDeleteId(item.id)} aria-label="Delete">
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}

          {!loading && filtered.length === 0 && (
            <div className="items-empty-state">No items match your search.</div>
          )}
          {loading && <div className="items-empty-state">Loading items…</div>}
        </div>
      </GlassCard>

      {/* Add / Edit — centered modal popup */}
      <Modal
        open={modalOpen}
        title={editingId ? "Edit Item" : "Add New Item"}
        subtitle={editingId ? "Update the piece details" : "Register a new jewellery piece"}
        onClose={() => setModalOpen(false)}
        width={560}
      >
        <div className="form-grid-2 mb-3">
          <div>
            <label className="form-label-lux" htmlFor="item-name">Item Name</label>
            <input id="item-name" className="glass-input" placeholder="e.g. Sapphire Royal Ring" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="item-group">Group</label>
            <FieldDropdown
              ariaLabel="Group"
              placeholder="Select Group"
              value={form.group}
              onChange={(v) => setForm({ ...form, group: v })}
              options={itemGroups.map((g) => ({ value: g.id, label: g.name }))}
            />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="item-category">Category</label>
            <FieldDropdown
              ariaLabel="Category"
              placeholder="Select Category"
              value={form.category}
              onChange={(v) => setForm({ ...form, category: v })}
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="item-quantity">Quantity</label>
            <input id="item-quantity" className="glass-input" type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="item-weight">Weight (g)</label>
            <input id="item-weight" className="glass-input" type="number" min="0" step="0.01" placeholder="0.00" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="item-purity">Purity</label>
            <FieldDropdown
              ariaLabel="Purity"
              placeholder="Select Purity"
              value={form.purity}
              onChange={(v) => setForm({ ...form, purity: v })}
              options={["24K", "22K", "18K", "14K", "PT950", "925"].map((p) => ({ value: p, label: p }))}
            />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="item-status">Status</label>
            <FieldDropdown
              ariaLabel="Status"
              placeholder="Select Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={["In Stock", "Reserved", "Sold"].map((s) => ({ value: s, label: s }))}
            />
          </div>
        </div>
        <div className="d-flex gap-2 justify-content-end">
          <Button variant="glass" size="sm" icon={<X size={15} />} onClick={() => setModalOpen(false)}>Cancel</Button>
          <Button variant="gold" size="sm" icon={<Save size={15} />} onClick={handleSave} disabled={saving}>{editingId ? "Save Changes" : "Add Item"}</Button>
        </div>
      </Modal>

      {/* Scoped responsive styles — self-contained, no external CSS dependency */}
      <style>{`
        .items-table-wrap {
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
        }

        .items-search-input {
          max-width: 400px;
          width: 100%;
        }

        .items-empty-state {
          padding: 1.5rem 1rem;
          text-align: center;
          opacity: 0.6;
          font-size: 0.85rem;
        }

        .items-page .items-grid-cols {
          display: grid !important;
          grid-template-columns: 2.4fr 0.7fr 1fr 0.9fr 1.1fr 1fr 1fr;
          width: 100%;
        }

        @media (max-width: 1024px) {
          .items-page .items-grid-cols {
            grid-template-columns: 2fr 0.7fr 0.9fr 0.8fr 1fr 1fr 0.9fr !important;
            font-size: 0.85rem;
          }
        }

        @media (max-width: 768px) {
          .items-search-input {
            max-width: 100%;
          }

          .items-page .data-table-head {
            display: none !important;
          }

          .items-page .inventory-row.items-grid-cols {
            display: flex !important;
            flex-direction: column;
            grid-template-columns: none !important;
            gap: 0.45rem;
            padding: 0.75rem;
            margin-bottom: 0.5rem;
            width: 100%;
          }

          .items-page .inventory-row__group {
            display: flex;
            align-items: center;
            gap: 0.6rem;
            width: 100%;
          }

          .items-page .inventory-row > [data-label] {
            display: flex;
            justify-content: space-between;
            align-items: center;
            width: 100%;
          }

          .items-page .inventory-row > [data-label]::before {
            content: attr(data-label);
            font-size: 0.66rem;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            opacity: 0.55;
            font-weight: 600;
            flex-shrink: 0;
            margin-right: 0.75rem;
          }

          .items-page .inventory-row__group[data-label]::before {
            display: none;
          }

          .items-page .row-action {
            justify-content: flex-end;
            gap: 0.5rem;
          }

          .items-page .row-action::before {
            content: none;
          }
        }
      `}</style>
    </div>
  );
}
