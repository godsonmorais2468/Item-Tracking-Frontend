import { useEffect, useState } from "react";
import { Mail, Phone, Building, Shield, Edit, Save, X } from "lucide-react";
import PageHero from "../../../components/hero/PageHero";
import GlassCard from "../../../components/common/GlassCard";
import SectionHeader from "../../../components/common/SectionHeader";
import Button from "../../../components/buttons/Button";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";

export default function Profile() {
  const { user, changeMpin, updateProfile } = useAuth();
  const toast = useToast();
  const initials = user?.full_name?.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  const [editing, setEditing] = useState(false);
  // Draft copy of the editable fields. Deliberately separate from `user`:
  // nothing typed here reaches the rest of the app until Save Changes
  // actually persists it.
  const [profile, setProfile] = useState({
    name: user?.full_name || "",
    email: user?.email || "",
  });

  // AuthContext re-pulls /profile/ every 60s, so `user` can change under us
  // (e.g. an Admin renames this account). Re-seed the draft from it while
  // not editing; never mid-edit, which would wipe what's being typed.
  useEffect(() => {
    if (editing) return;
    setProfile({ name: user?.full_name || "", email: user?.email || "" });
  }, [user?.full_name, user?.email, editing]);

  const [security, setSecurity] = useState({ currentMpin: "", newMpin: "", confirmMpin: "" });

  const startEdit = () => {
    setProfile({ name: user?.full_name || "", email: user?.email || "" });
    setEditing(true);
  };

  // Explicit discard — reverts the draft to what the server currently holds.
  const cancelEdit = () => {
    setProfile({ name: user?.full_name || "", email: user?.email || "" });
    setEditing(false);
  };

  const saveProfile = async () => {
    if (!profile.name.trim()) {
      toast("Full name is required", "error");
      return;
    }
    try {
      await updateProfile(profile.name.trim(), profile.email.trim());
      setEditing(false);
      toast("Profile Updated Successfully");
    } catch (err) {
      toast(err.message || "Failed to update profile.", "error");
    }
  };

  const updateSecurity = async () => {
    if (!security.currentMpin || !security.newMpin) {
      toast("Enter your current and new MPIN", "error");
      return;
    }
    if (security.newMpin !== security.confirmMpin) {
      toast("MPIN values don't match", "error");
      return;
    }
    try {
      await changeMpin(security.currentMpin, security.newMpin, security.confirmMpin);
      setSecurity({ currentMpin: "", newMpin: "", confirmMpin: "" });
      toast("MPIN Updated Successfully");
    } catch (err) {
      toast(err.message || "Failed to update MPIN", "error");
    }
  };

  return (
    <div className="lux-container" style={{ maxWidth: 900 }}>
      <PageHero
        eyebrow="Account"
        title="My Profile"
        subtitle="View and manage your account information"
      />

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="fade-in-up">
            <GlassCard style={{ textAlign: "center" }}>
              <div
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 20,
                  background: "linear-gradient(135deg, var(--gold), #b8941f)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 1rem",
                  fontSize: "1.7rem",
                  fontWeight: 700,
                  color: "#0a0a0a",
                  fontFamily: "var(--font-heading)",
                  boxShadow: "0 8px 32px rgba(212,175,55,0.3)",
                }}
              >
                {initials}
              </div>
              {/* Server truth, not the edit draft — otherwise typing a new
                  name changes the card instantly and it looks already saved. */}
              <h3 style={{ fontFamily: "var(--font-heading)", fontSize: "1.15rem" }}>{user?.full_name}</h3>
              <p style={{ color: "var(--gold)", fontSize: "0.8rem", marginTop: 4 }}>{user?.role}</p>
              <div className="divider-gold my-3" />
              <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                <div className="d-flex align-items-center justify-content-center gap-2 mb-2">
                  <Building size={13} /> {user?.branch}
                </div>
                <div className="d-flex align-items-center justify-content-center gap-2">
                  <Shield size={13} /> {user?.role} Access Level
                </div>
              </div>
              {/* While editing this is a real Cancel, not a dead "Editing…"
                  label: it discards the draft. Saving is Save Changes only. */}
              {editing ? (
                <Button variant="glass" size="sm" icon={<X size={15} />} className="mt-3 w-100" onClick={cancelEdit}>
                  Cancel
                </Button>
              ) : (
                <Button variant="glass" size="sm" icon={<Edit size={15} />} className="mt-3 w-100" onClick={startEdit}>
                  Edit Profile
                </Button>
              )}
            </GlassCard>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="fade-in-up">
            <GlassCard className="mb-3">
              <SectionHeader title="Personal Information" subtitle="Your account details" />
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label-lux" htmlFor="profile-name">Full Name</label>
                  <input
                    id="profile-name"
                    className="glass-input"
                    value={profile.name}
                    disabled={!editing}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label-lux" htmlFor="profile-email">Email</label>
                  <div style={{ position: "relative" }}>
                    <Mail size={15} color="var(--muted)" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }} />
                    <input
                      id="profile-email"
                      className="glass-input"
                      style={{ paddingLeft: 38 }}
                      value={profile.email}
                      disabled={!editing}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    />
                  </div>
                </div>
                <div className="col-md-6">
                  <label className="form-label-lux" htmlFor="profile-phone">Phone</label>
                  <div style={{ position: "relative" }}>
                    <Phone size={15} color="var(--muted)" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }} />
                    {/* Always read-only: phone is the login identifier and is
                        Admin-managed. PATCH /api/profile/ only accepts
                        full_name and email, so anything typed here would be
                        silently dropped on save. */}
                    <input
                      id="profile-phone"
                      className="glass-input"
                      style={{ paddingLeft: 38 }}
                      value={user?.phone_number || ""}
                      disabled
                      readOnly
                    />
                  </div>
                </div>
                <div className="col-md-6">
                  <label className="form-label-lux" htmlFor="profile-branch">Assigned Branch</label>
                  <input id="profile-branch" className="glass-input" defaultValue={user?.branch} disabled />
                </div>
              </div>
              {editing && (
                <div className="d-flex gap-2">
                  <Button variant="gold" size="sm" icon={<Save size={15} />} onClick={saveProfile}>
                    Save Changes
                  </Button>
                  <Button variant="glass" size="sm" icon={<X size={15} />} onClick={cancelEdit}>
                    Cancel
                  </Button>
                </div>
              )}
            </GlassCard>

            <GlassCard>
              <SectionHeader title="Security" subtitle="Change your MPIN" />
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label-lux" htmlFor="security-current-mpin">Current MPIN</label>
                  <input
                    id="security-current-mpin"
                    className="glass-input"
                    type="password"
                    maxLength={4}
                    placeholder="••••"
                    value={security.currentMpin}
                    onChange={(e) => setSecurity({ ...security, currentMpin: e.target.value.replace(/\D/g, "") })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label-lux" htmlFor="security-new-mpin">New MPIN (4 digits)</label>
                  <input
                    id="security-new-mpin"
                    className="glass-input"
                    type="password"
                    maxLength={4}
                    placeholder="••••"
                    value={security.newMpin}
                    onChange={(e) => setSecurity({ ...security, newMpin: e.target.value.replace(/\D/g, "") })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label-lux" htmlFor="security-confirm-mpin">Confirm MPIN</label>
                  <input
                    id="security-confirm-mpin"
                    className="glass-input"
                    type="password"
                    maxLength={4}
                    placeholder="••••"
                    value={security.confirmMpin}
                    onChange={(e) => setSecurity({ ...security, confirmMpin: e.target.value.replace(/\D/g, "") })}
                  />
                </div>
              </div>
              <Button variant="gold" size="sm" onClick={updateSecurity}>Update Security</Button>
            </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}
