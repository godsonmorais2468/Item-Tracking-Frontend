import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import SearchBar from "../inputs/SearchBar";

export default function Navbar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const initials = user?.full_name
    ?.split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const goToProfile = () => navigate(user?.role === "Admin" ? "/admin/profile" : "/staff/profile");

  return (
    <nav className = "navbar-lux">
      <div className = "d-flex align-items-center gap-3 navbar-row navbar-row--search">
        <SearchBar />
      </div>
      <div className = "d-flex align-items-center gap-3 navbar-row navbar-row--actions">
        <div
          className = "navbar-profile"
          role="button"
          tabIndex={0}
          onClick={goToProfile}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && goToProfile()}
          style={{ cursor: "pointer" }}
        >
          <div className = "d-none d-sm-flex flex-column text-end">
            <span style={{ fontSize: "0.82rem", color: "var(--white)", fontWeight: 500 }}>
              {user?.full_name}
            </span>
            <span style={{ fontSize: "0.7rem", color: "var(--gold)" }}>
              {user?.role}
            </span>
          </div>
          <div className = "navbar-profile__avatar">{initials}</div>
        </div>
      </div>
    </nav>
  );
}
