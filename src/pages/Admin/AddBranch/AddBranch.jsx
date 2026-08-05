import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Save, X } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import Button from "../../../components/buttons/Button";
import MpinDialog from "../../../components/common/MpinDialog";
import FieldDropdown from "../../../components/common/FieldDropdown";
import { useToast } from "../../../context/ToastContext";
import { createBranch } from "../../../api/branches";
import { listUsers } from "../../../api/users";

const emptyForm = { name: "", code: "", manager: "", phone: "" };

export default function AddBranch() {
  const navigate = useNavigate();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [showMpin, setShowMpin] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listUsers().then(setUsers).catch(() => toast("Couldn't load users", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) {
      toast("Branch name and code are required", "error");
      return;
    }
    setShowMpin(true);
  };

  const completeSave = async () => {
    setShowMpin(false);
    setSubmitting(true);
    try {
      await createBranch({
        name: form.name.trim(),
        code: form.code.trim(),
        manager: form.manager || null,
        phone: form.phone.trim(),
      });
      toast("Branch Added Successfully");
      navigate("/admin/branches");
    } catch (err) {
      toast(err.message || "Failed to create branch.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="lux-container" style={{ maxWidth: 900 }}>
      <PageHero
        eyebrow="Network"
        title="Add New Branch"
        subtitle="Register a new premium atelier in the LUXORA network"
      />

      <GlassCard>
        <form onSubmit={handleSubmit}>
          <div className="form-section-title">Branch Information</div>
          <div className="form-section-sub">Enter the details for the new branch location. Stock is added later from the Branches page.</div>

          <div className="form-grid-2 mb-3">
            <div>
              <label className="form-label-lux" htmlFor="branch-name">Branch Name</label>
              <input id="branch-name" className="glass-input" placeholder="e.g. Tokyo Ginza Atelier" value={form.name} onChange={update("name")} required />
            </div>
            <div>
              <label className="form-label-lux" htmlFor="branch-code">Branch Code</label>
              <input id="branch-code" className="glass-input" placeholder="e.g. TYO-07" value={form.code} onChange={update("code")} required />
            </div>
          </div>

          <div className="form-grid-2 mb-4">
            <div>
              <label className="form-label-lux" htmlFor="branch-manager">Manager</label>
              <FieldDropdown
                ariaLabel="Manager"
                placeholder="No manager assigned"
                value={form.manager}
                onChange={(v) => setForm({ ...form, manager: v })}
                options={[{ value: "", label: "No manager assigned" }, ...users.map((u) => ({ value: String(u.id), label: `${u.full_name} (${u.role})` }))]}
              />
            </div>
            <div>
              <label className="form-label-lux" htmlFor="branch-phone">Phone Number</label>
              <input id="branch-phone" className="glass-input" placeholder="+xx xxx xxx xxxx" value={form.phone} onChange={update("phone")} />
            </div>
          </div>

          <div className="d-flex gap-2">
            <Button variant="gold" type="submit" size="sm" icon={<Save size={15} />} disabled={submitting}>
              {submitting ? "Saving…" : "Save Branch"}
            </Button>
            <Button variant="glass" size="sm" icon={<X size={15} />} onClick={() => setForm(emptyForm)}>
              Cancel
            </Button>
          </div>
        </form>
      </GlassCard>

      <MpinDialog
        open={showMpin}
        title="Authorize Branch Creation"
        onClose={() => setShowMpin(false)}
        onSuccess={completeSave}
      />
    </div>
  );
}
