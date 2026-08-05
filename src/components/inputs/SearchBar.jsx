import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { listBranches } from "../../api/branches";
import { listItems } from "../../api/items";
import { listItemGroups, listCategories } from "../../api/inventory";
import { listUsers } from "../../api/users";
import { adminNav, staffNav } from "../../config/navigation";

/** Which page "owns" the search right now. Dashboard = global (can jump to
 * any menu or entity); every other page is scoped to whatever that menu's
 * own entity type is, so results stay relevant to what's on screen. Falls
 * back to the pre-existing branch/item search for pages that don't have a
 * dedicated entity (Reports, Opening/Closing Stock, Adjustments, Profile) —
 * this preserves the exact prior behavior on those routes. */
function resolveMode(pathname, role) {
  if (pathname === "/admin/dashboard" || pathname === "/staff/dashboard") return "global";
  if (role === "Admin") {
    if (pathname.startsWith("/admin/branches")) return "branches";
    if (pathname.startsWith("/admin/item-groups")) return "itemGroups";
    if (pathname.startsWith("/admin/categories")) return "categories";
    if (pathname.startsWith("/admin/users")) return "users";
    return "branches";
  }
  return "items";
}

function flattenNav(sections) {
  return sections.flatMap((section) => section.items);
}

export default function SearchBar({ placeholder = "Search items, branches, codes..." }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rect, setRect] = useState(null);
  const wrapRef = useRef(null);
  const panelRef = useRef(null);

  const mode = resolveMode(location.pathname, user?.role);

  useEffect(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        let matches = [];

        const branchMatches = async () => {
          const branches = await listBranches();
          return branches
            .filter((b) => b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q))
            .slice(0, 8)
            .map((b) => ({
              id: `branch-${b.id}`,
              label: b.name,
              sub: b.code,
              onSelect: () => navigate(`/admin/branches/${b.id}`),
            }));
        };

        const itemMatches = async () => {
          const items = await listItems();
          return items
            .filter(
              (i) =>
                i.name.toLowerCase().includes(q) ||
                i.code.toLowerCase().includes(q) ||
                i.barcode.toLowerCase().includes(q)
            )
            .slice(0, 8)
            .map((i) => ({
              id: `item-${i.id}`,
              label: i.name,
              sub: `${i.code} · ${i.category_name}`,
              onSelect: () => navigate(`/staff/items?q=${encodeURIComponent(i.code)}`),
            }));
        };

        if (mode === "global") {
          const navSection = user?.role === "Admin" ? adminNav : staffNav;
          const navMatches = flattenNav(navSection)
            .filter((item) => item.label.toLowerCase().includes(q))
            .slice(0, 5)
            .map((item) => ({
              id: `menu-${item.path}`,
              label: item.label,
              sub: "Menu",
              onSelect: () => navigate(item.path),
            }));
          const entityMatches = await (user?.role === "Admin" ? branchMatches() : itemMatches());
          matches = [...navMatches, ...entityMatches].slice(0, 8);
        } else if (mode === "branches") {
          matches = await branchMatches();
        } else if (mode === "items") {
          matches = await itemMatches();
        } else if (mode === "itemGroups") {
          const groups = await listItemGroups();
          matches = groups
            .filter((g) => g.name.toLowerCase().includes(q) || g.code.toLowerCase().includes(q))
            .slice(0, 8)
            .map((g) => ({
              id: `group-${g.id}`,
              label: g.name,
              sub: g.code,
              onSelect: () => navigate(`/admin/item-groups?highlight=${g.id}`),
            }));
        } else if (mode === "categories") {
          const categories = await listCategories();
          matches = categories
            .filter((c) => c.name.toLowerCase().includes(q))
            .slice(0, 8)
            .map((c) => ({
              id: `category-${c.id}`,
              label: c.name,
              sub: c.status,
              onSelect: () => navigate(`/admin/categories?highlight=${c.id}`),
            }));
        } else if (mode === "users") {
          const users = await listUsers();
          matches = users
            .filter(
              (u) =>
                u.full_name.toLowerCase().includes(q) ||
                u.phone_number.includes(q) ||
                (u.email || "").toLowerCase().includes(q)
            )
            .slice(0, 8)
            .map((u) => ({
              id: `user-${u.id}`,
              label: u.full_name,
              sub: u.phone_number,
              onSelect: () => navigate(`/admin/users/manage?highlight=${u.id}`),
            }));
        }

        if (!cancelled) {
          setResults(matches);
          setOpen(true);
          if (wrapRef.current) setRect(wrapRef.current.getBoundingClientRect());
        }
      } catch {
        if (!cancelled) {
          setResults([]);
          setOpen(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, user, navigate, mode]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (
        wrapRef.current && !wrapRef.current.contains(e.target) &&
        panelRef.current && !panelRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const clear = () => {
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  return (
    <div className="navbar-search" ref={wrapRef}>
      <Search size={18} color="var(--muted)" strokeWidth={1.5} />
      <input
        type="text"
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        onKeyDown={(e) => e.key === "Escape" && clear()}
        aria-label="Search"
      />
      {query && (
        <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={clear} aria-label="Clear search">
          <X size={15} color="var(--muted)" strokeWidth={1.5} />
        </button>
      )}

      {open &&
        rect &&
        createPortal(
          <div
            ref={panelRef}
            className="navbar-search__panel"
            style={{ position: "fixed", top: rect.bottom + 8, left: rect.left, width: Math.max(rect.width, 260), zIndex: 3000 }}
          >
            {loading && <div className="navbar-search__empty">Searching…</div>}
            {!loading && results.length === 0 && <div className="navbar-search__empty">No matches found.</div>}
            {!loading &&
              results.map((r) => (
                <div
                  key={r.id}
                  className="navbar-search__option"
                  onClick={() => {
                    r.onSelect();
                    clear();
                  }}
                >
                  <div className="navbar-search__option-label">{r.label}</div>
                  <div className="navbar-search__option-sub">{r.sub}</div>
                </div>
              ))}
          </div>,
          document.body
        )}

      <style>{`
        .navbar-search__panel {
          background: #14120d;
          border: 1px solid var(--gold-soft, rgba(212,175,55,0.3));
          border-radius: 10px;
          overflow: hidden auto;
          max-height: 320px;
          box-shadow: 0 12px 32px rgba(0,0,0,0.45);
        }

        .navbar-search__option {
          padding: 0.6rem 0.9rem;
          cursor: pointer;
          border-bottom: 1px solid rgba(255,255,255,0.05);
        }

        .navbar-search__option:last-child {
          border-bottom: none;
        }

        .navbar-search__option:hover {
          background: rgba(255,255,255,0.06);
        }

        .navbar-search__option-label {
          font-weight: 600;
          font-size: 0.88rem;
          color: #f2ede3;
        }

        .navbar-search__option-sub {
          font-size: 0.74rem;
          color: var(--muted);
          margin-top: 2px;
        }

        .navbar-search__empty {
          padding: 0.75rem 0.9rem;
          font-size: 0.85rem;
          opacity: 0.6;
        }
      `}</style>
    </div>
  );
}
