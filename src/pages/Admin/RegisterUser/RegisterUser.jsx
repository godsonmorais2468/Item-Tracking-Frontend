import { useEffect, useState } from "react";
import { Save, X, CheckCircle2 } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import Button from "../../../components/buttons/Button";
import MpinDialog from "../../../components/common/MpinDialog";
import FieldDropdown from "../../../components/common/FieldDropdown";
import { useToast } from "../../../context/ToastContext";
import { createStaffUser } from "../../../api/users";
import { listBranches } from "../../../api/branches";

const emptyForm = { name: "", email: "", phone: "", role: "Staff", branchId: "", accessibility: "Local", password: "", confirmPassword: "" };

export default function RegisterUser() {
  const toast = useToast();
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [showMpin, setShowMpin] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listBranches().then(setBranches).catch(() => toast("Couldn't load branches", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  // Role drives the branch dropdown: "All Branches (Admin)" is only a valid
  // choice for Admins. Switching to Staff clears any all-branches selection.
  const handleRoleChange = (role) => {
    setForm((f) => ({ ...f, role, branchId: role === "Staff" && f.branchId === "" ? "" : f.branchId }));
  };

  const handleRegister = (e) => {
    e.preventDefault();
    setSuccessMsg(false);
    if (!form.name.trim() || !form.email.trim() || !form.password) return;
    if (form.role === "Staff" && !form.branchId) {
      toast("Please assign a branch for staff users", "error");
      return;
    }
    // Backend requires phone_number as an exact 10-digit login identifier.
    if (!/^\d{10}$/.test(form.phone.trim())) {
      toast("Phone number must be exactly 10 digits", "error");
      return;
    }
    if (form.password.length < 8) {
      toast("Password must be at least 8 characters", "error");
      return;
    }
    if (form.password !== form.confirmPassword) {
      toast("Passwords don't match", "error");
      return;
    }
    setShowMpin(true);
  };

  const completeRegistration = async () => {
    setShowMpin(false);
    const branch = branches.find((b) => String(b.id) === form.branchId);
    setSubmitting(true);
    try {
      await createStaffUser({
        full_name: form.name.trim(),
        email: form.email.trim(),
        phone_number: form.phone.trim(),
        role: form.role,
        assigned_branch: form.role === "Admin" ? "" : branch?.name || "",
        accessibility: form.accessibility,
        password: form.password,
      });
      setForm(emptyForm);
      setSuccessMsg(true);
      toast("User Registered Successfully");
    } catch (err) {
      toast(err.message || "Failed to register user.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="lux-container" style={{ maxWidth: 900 }}>
      <PageHero
        eyebrow="Access Control"
        title="Register User"
        subtitle="Create a new staff or admin account"
      />

      {successMsg && (
        <GlassCard
          className="mb-3"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            border: "1px solid var(--success)",
            background: "rgba(46, 204, 113, 0.08)",
          }}
        >
          <CheckCircle2 size={18} color="var(--success)" />
          <span style={{ color: "var(--success)", fontWeight: 600, fontSize: "0.88rem" }}>
            User registered successfully.
          </span>
        </GlassCard>
      )}

      <GlassCard>
        <form onSubmit={handleRegister}>
          <div className="form-section-title">User Information</div>
          <div className="form-section-sub">Personal details and credentials.</div>

          <div className="form-grid-2 mb-3">
            <div>
              <label className="form-label-lux" htmlFor="reg-full-name">Full Name</label>
              <input id="reg-full-name" className="glass-input" placeholder="Enter full name" value={form.name} onChange={update("name")} required />
            </div>
            <div>
              <label className="form-label-lux" htmlFor="reg-email">Email Address</label>
              <input id="reg-email" className="glass-input" type="email" placeholder="name@luxora.io" value={form.email} onChange={update("email")} required />
            </div>
          </div>

          <div className="form-grid-2 mb-3">
            <div>
              <label className="form-label-lux" htmlFor="reg-phone">Phone Number</label>
              <input id="reg-phone" className="glass-input" placeholder="10-digit phone number" value={form.phone} onChange={update("phone")} required />
            </div>
            <div>
              <label className="form-label-lux" htmlFor="reg-role">Role</label>
              <FieldDropdown
                ariaLabel="Role"
                placeholder="Select Role"
                value={form.role}
                onChange={handleRoleChange}
                options={[{ value: "Staff", label: "Staff" }, { value: "Admin", label: "Admin" }]}
              />
            </div>
          </div>

          <div className="form-grid-2 mb-3">
            <div>
              <label className="form-label-lux" htmlFor="reg-branch">Assigned Branch</label>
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
            <div>
              <label className="form-label-lux" htmlFor="reg-accessibility">Accessibility</label>
              <FieldDropdown
                ariaLabel="Accessibility"
                placeholder="Select Accessibility"
                value={form.accessibility}
                onChange={(v) => setForm({ ...form, accessibility: v })}
                options={[{ value: "Local", label: "Local" }, { value: "Public", label: "Public" }]}
              />
            </div>
          </div>

          <div className="form-grid-2 mb-4">
            <div>
              <label className="form-label-lux" htmlFor="reg-password">Password</label>
              <input id="reg-password" className="glass-input" type="password" placeholder="Set initial password" value={form.password} onChange={update("password")} required />
            </div>
            <div>
              <label className="form-label-lux" htmlFor="reg-confirm-password">Confirm Password</label>
              <input id="reg-confirm-password" className="glass-input" type="password" placeholder="Confirm password" value={form.confirmPassword} onChange={update("confirmPassword")} required />
            </div>
          </div>

          <div className="d-flex gap-2">
            <Button variant="gold" type="submit" size="sm" icon={<Save size={15} />} disabled={submitting}>
              {submitting ? "Registering…" : "Register User"}
            </Button>
            <Button variant="glass" size="sm" icon={<X size={15} />} onClick={() => setForm(emptyForm)}>
              Cancel
            </Button>
          </div>
        </form>
      </GlassCard>

      <MpinDialog
        open={showMpin}
        title="Authorize User Registration"
        onClose={() => setShowMpin(false)}
        onSuccess={completeRegistration}
      />
    </div>
  );
}