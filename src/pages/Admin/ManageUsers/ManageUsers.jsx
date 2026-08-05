import { useEffect, useState } from "react";
import { Pencil, Trash2, Shield, Mail, Phone, Save, X, Check } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import Button from "../../../components/buttons/Button";
import Modal from "../../../components/common/Modal";
import FieldDropdown from "../../../components/common/FieldDropdown";
import { useToast } from "../../../context/ToastContext";
import { useHighlightFromQuery } from "../../../hooks/useHighlightFromQuery";
import { listUsers, updateUser, deleteUser as deleteUserApi, toggleUserStatus } from "../../../api/users";
import { listBranches } from "../../../api/branches";

const emptyForm = { name: "", email: "", role: "Staff", branchId: "", accessibility: "Local", newPassword: "" };

export default function ManageUsers() {
  const toast = useToast();
  useHighlightFromQuery();
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [statusChangeTarget, setStatusChangeTarget] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const refresh = () =>
    Promise.all([listUsers(), listBranches()])
      .then(([u, b]) => {
        setUsers(u);
        setBranches(b);
      })
      .catch(() => toast("Couldn't load users", "error"))
      .finally(() => setLoading(false));

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = users.filter(
    (u) =>
      u.full_name.toLowerCase().includes(query.toLowerCase()) ||
      (u.email || "").toLowerCase().includes(query.toLowerCase()) ||
      u.role.toLowerCase().includes(query.toLowerCase())
  );

  const startEdit = (u) => {
    setEditingId(u.id);
    const matchedBranch = branches.find((b) => b.name === u.assigned_branch);
    setForm({
      name: u.full_name,
      email: u.email || "",
      role: u.role,
      branchId: matchedBranch ? String(matchedBranch.id) : "",
      accessibility: u.accessibility || "Local",
      newPassword: "",
    });
  };

  // Role drives the branch dropdown, same behavior as Register User:
  // "All Branches (Admin)" is only a valid choice for Admins.
  const handleRoleChange = (role) => {
    setForm((f) => ({ ...f, role, branchId: role === "Staff" && f.branchId === "" ? "" : f.branchId }));
  };

  const saveEdit = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast("Name and email are required", "error");
      return;
    }
    if (form.role === "Staff" && !form.branchId) {
      toast("Please assign a branch for staff users", "error");
      return;
    }
    if (form.newPassword && form.newPassword.length < 8) {
      toast("New password must be at least 8 characters", "error");
      return;
    }
    const branch = branches.find((b) => String(b.id) === form.branchId);
    const payload = {
      full_name: form.name.trim(),
      email: form.email.trim(),
      role: form.role,
      assigned_branch: form.role === "Admin" ? "" : branch?.name || "",
      accessibility: form.accessibility,
    };
    if (form.newPassword) payload.password = form.newPassword;
    try {
      await updateUser(editingId, payload);
      setEditingId(null);
      toast(
        form.newPassword
          ? "User Updated — password reset, they'll set a new MPIN on next login"
          : "User Updated Successfully"
      );
      refresh();
    } catch (err) {
      toast(err.message || "Failed to update user.", "error");
    }
  };

  // Newest user shows first.
  const sortedFiltered = [...filtered].sort((a, b) => b.id - a.id);

  const handleDelete = async (id) => {
    try {
      await deleteUserApi(id);
      setConfirmDeleteId(null);
      toast("User Deleted Successfully");
      refresh();
    } catch (err) {
      toast(err.message || "Failed to delete user.", "error");
    }
  };

  // Status change requires confirmation before it takes effect.
  const requestStatusChange = (u) => {
    setStatusChangeTarget(u);
  };

  const confirmStatusChange = async () => {
    if (!statusChangeTarget) return;
    try {
      const updated = await toggleUserStatus(statusChangeTarget.id);
      setUsers((prev) => prev.map((x) => (x.id === statusChangeTarget.id ? updated : x)));
      toast(`Status updated to ${updated.status}`);
      setStatusChangeTarget(null);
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
            align-items: center;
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
        eyebrow="Access Control"
        title="Manage Users"
        subtitle="Click a status badge to toggle it — edit and delete inline"
      />

      <GlassCard className="mb-3">
        <input
          className="glass-input"
          placeholder="Search by name, email, or role..."
          aria-label="Search users by name, email, or role"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ maxWidth: 400 }}
        />
      </GlassCard>

      <GlassCard>
        {loading ? (
          <div className="empty-state">Loading users…</div>
        ) : (
          <>
            <div className="data-table-head" style={{ gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr" }}>
              <span>Name / Branch</span>
              <span>Phone Number / Email</span>
              <span>Role</span>
              <span>Status</span>
              <span>Actions</span>
            </div>
            {sortedFiltered.map((u) => (
              <div
                key={u.id}
                id={`row-${u.id}`}
                className="inventory-row"
                style={{ gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr" }}
              >
                {/* Name / Branch — stacked, Branch directly below Name */}
                <div className="inventory-row__group" style={{ flexDirection: "row", alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      background: u.role === "Admin" ? "linear-gradient(135deg, var(--gold), #b8941f)" : "rgba(255,255,255,0.06)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      color: u.role === "Admin" ? "#0a0a0a" : "var(--white)",
                      flexShrink: 0,
                    }}
                  >
                    {u.full_name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <div className="inventory-row__name">{u.full_name}</div>
                    <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>{u.assigned_branch || "All Branches"}</div>
                  </div>
                </div>

                {/* Phone Number / Email — stacked, Email directly below Phone Number */}
                <div className="inventory-row__value" data-label="Phone / Email" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, fontSize: "0.78rem" }}>
                  <span>
                    <Phone size={11} style={{ display: "inline", marginRight: 4 }} />
                    {u.phone_number || "—"}
                  </span>
                  <span style={{ color: "var(--muted)" }}>
                    <Mail size={11} style={{ display: "inline", marginRight: 4 }} />
                    {u.email || "—"}
                  </span>
                </div>

                <div className="inventory-row__value" data-label="Role">
                  <span className={`badge-lux ${u.role === "Admin" ? "badge-lux--gold" : "badge-lux--neutral"}`}>
                    {u.role === "Admin" && <Shield size={11} />}
                    {u.role}
                  </span>
                </div>

                <div className="inventory-row__value" data-label="Status">
                  <button
                    className={`badge-lux ${u.status === "Active" ? "badge-lux--success" : "badge-lux--danger"}`}
                    onClick={() => requestStatusChange(u)}
                    title="Click to change status"
                    style={{ cursor: "pointer" }}
                  >
                    {u.status}
                  </button>
                </div>

                <div className="row-action">
                  {confirmDeleteId === u.id ? (
                    <>
                      <button className="icon-btn" style={{ color: "var(--danger)" }} onClick={() => handleDelete(u.id)} aria-label="Confirm delete">
                        <Check size={15} />
                      </button>
                      <button className="icon-btn" onClick={() => setConfirmDeleteId(null)} aria-label="Cancel delete">
                        <X size={15} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="icon-btn" onClick={() => startEdit(u)} aria-label="Edit">
                        <Pencil size={15} />
                      </button>
                      <button
                        className="icon-btn"
                        style={{ color: u.in_use ? "var(--muted)" : "var(--danger)", opacity: u.in_use ? 0.5 : 1, cursor: u.in_use ? "not-allowed" : "pointer" }}
                        onClick={() => !u.in_use && setConfirmDeleteId(u.id)}
                        disabled={u.in_use}
                        aria-label="Delete"
                        title={u.in_use ? "Cannot delete: still assigned to or managing a branch" : "Delete"}
                      >
                        <Trash2 size={15} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {sortedFiltered.length === 0 && <div className="empty-state">No users found.</div>}
          </>
        )}
      </GlassCard>

      {/* Edit user — centered modal popup */}
      <Modal open={!!editingId} title="Edit User" subtitle="Update account details" onClose={() => setEditingId(null)}>
        <div className="form-grid-2 mb-3">
          <div>
            <label className="form-label-lux" htmlFor="edit-user-name">Full Name</label>
            <input id="edit-user-name" className="glass-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="form-label-lux" htmlFor="edit-user-email">Email</label>
            <input id="edit-user-email" className="glass-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
        </div>
        <div className="mb-3">
          <label className="form-label-lux" htmlFor="edit-user-role">Role</label>
          <FieldDropdown
            ariaLabel="Role"
            placeholder="Select Role"
            value={form.role}
            onChange={handleRoleChange}
            options={[{ value: "Staff", label: "Staff" }, { value: "Admin", label: "Admin" }]}
          />
        </div>
        <div className="mb-3">
          <label className="form-label-lux" htmlFor="edit-user-branch">Assigned Branch</label>
          <FieldDropdown
            ariaLabel="Assigned Branch"
            placeholder="Select branch…"
            value={form.branchId}
            onChange={(v) => setForm({ ...form, branchId: v })}
            options={[
              ...(form.role === "Admin" ? [{ value: "", label: "All Branches (Admin)" }] : []),
              ...branches.map((b) => ({ value: String(b.id), label: b.name })),
            ]}
          />
        </div>
        <div className="mb-3">
          <label className="form-label-lux" htmlFor="edit-user-accessibility">Accessibility</label>
          <FieldDropdown
            ariaLabel="Accessibility"
            placeholder="Select Accessibility"
            value={form.accessibility}
            onChange={(v) => setForm({ ...form, accessibility: v })}
            options={[{ value: "Local", label: "Local" }, { value: "Public", label: "Public" }]}
          />
        </div>
        <div className="mb-3">
          <label className="form-label-lux" htmlFor="edit-user-new-password">New Password</label>
          <input
            id="edit-user-new-password"
            className="glass-input"
            type="password"
            placeholder="Leave blank to keep current password"
            value={form.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
          />
          {form.newPassword && (
            <p style={{ fontSize: "0.74rem", color: "var(--muted)", marginTop: 6 }}>
              Setting a new password resets this user's MPIN — they'll sign in with the new password and set a fresh MPIN next time.
            </p>
          )}
        </div>
        <div className="d-flex gap-2 justify-content-end">
          <Button variant="glass" size="sm" icon={<X size={15} />} onClick={() => setEditingId(null)}>Cancel</Button>
          <Button variant="gold" size="sm" icon={<Save size={15} />} onClick={saveEdit}>Save Changes</Button>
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
              Are you sure you want to change <strong style={{ color: "var(--white)" }}>{statusChangeTarget.full_name}</strong> from{" "}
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
