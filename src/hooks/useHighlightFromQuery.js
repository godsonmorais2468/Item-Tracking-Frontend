import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Reads ?highlight=<id> from the URL (set by the top-bar SearchBar when a
 * result lives on a flat list page with no separate detail route — Item
 * Groups, Categories, Manage Users) and scrolls/flashes the matching row,
 * so the search still "shows details of the particular menu" without
 * needing a dedicated detail page for every entity type.
 * Give the target row `id={`row-${entity.id}`}` for this to find it.
 */
export function useHighlightFromQuery() {
  const location = useLocation();

  useEffect(() => {
    const id = new URLSearchParams(location.search).get("highlight");
    if (!id) return undefined;

    // The row this targets usually doesn't exist yet on the very first
    // effect run — the page's own list is still loading over the network.
    // Retry for a few seconds instead of giving up on the first miss.
    let attempts = 0;
    let retryTimer;
    let clearHighlightTimer;

    const tryHighlight = () => {
      const el = document.getElementById(`row-${id}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add("search-highlight");
        clearHighlightTimer = setTimeout(() => el.classList.remove("search-highlight"), 2000);
        return;
      }
      attempts += 1;
      if (attempts < 20) retryTimer = setTimeout(tryHighlight, 150);
    };

    tryHighlight();
    return () => {
      clearTimeout(retryTimer);
      clearTimeout(clearHighlightTimer);
    };
  }, [location.search]);
}
