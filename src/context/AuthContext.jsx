import { createContext, useContext, useEffect, useRef, useState } from "react";
import { apiRequest, clearTokens, setTokens } from "../api/client";

const AuthContext = createContext(undefined);
const USER_KEY = "luxora_user";

/** Backend returns `assigned_branch`; the rest of the app reads `user.branch`
 * everywhere (Navbar, Dashboard, ManageUsers, ...) — normalized here, once,
 * instead of touching every page that already reads `.branch`. */
function normalizeUser(apiUser) {
  return {
    id: apiUser.id,
    phone_number: apiUser.phone_number,
    full_name: apiUser.full_name,
    email: apiUser.email || "",
    role: apiUser.role,
    branch: apiUser.assigned_branch || "All Branches",
    status: apiUser.status,
  };
}

export function AuthProvider({ children }) {
  // localStorage (not sessionStorage) so the session survives screen sleep,
  // tab discards, and browser restarts — the user stays signed in until they
  // explicitly log out.
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading] = useState(false);

  // Bridges the password step to the set-mpin step. Deliberately kept out
  // of state/localStorage — it's a short-lived, single-use credential that
  // has no business surviving a refresh or being inspectable in React devtools.
  const mpinSetupTokenRef = useRef(null);

  const persistUser = (u) => {
    setUser(u);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
  };

  /** Step 1 of login: does this phone number have an account, and has it already got an MPIN? */
  const checkPhone = async (phone) => {
    return apiRequest("/auth/check-phone/", {
      method: "POST",
      body: { phone_number: phone },
      auth: false,
    });
  };

  /** First-time login only. Does NOT start a session — just unlocks the set-MPIN step. */
  const loginWithPassword = async (phone, password) => {
    const result = await apiRequest("/auth/login-password/", {
      method: "POST",
      body: { phone_number: phone, password },
      auth: false,
    });
    mpinSetupTokenRef.current = result.mpin_setup_token;
    return result;
  };

  /** "Forgot MPIN" on the login screen: re-verify with password, then reuse
   * the exact same set-MPIN step/token flow as first-time login. */
  const forgotMpin = async (phone, password) => {
    const result = await apiRequest("/auth/forgot-mpin/", {
      method: "POST",
      body: { phone_number: phone, password },
      auth: false,
    });
    mpinSetupTokenRef.current = result.mpin_setup_token;
    return result;
  };

  /** Every login after the first. */
  const loginWithMpin = async (phone, mpin) => {
    const result = await apiRequest("/auth/login-mpin/", {
      method: "POST",
      body: { phone_number: phone, mpin },
      auth: false,
    });
    setTokens({ access: result.access, refresh: result.refresh });
    const normalized = normalizeUser(result.user);
    persistUser(normalized);
    return normalized;
  };

  /** Called right after loginWithPassword, using the token it stashed. */
  const setMpin = async (mpin, confirmMpin) => {
    if (!mpinSetupTokenRef.current) {
      throw new Error("Your session expired. Please sign in again.");
    }
    const result = await apiRequest("/auth/set-mpin/", {
      method: "POST",
      body: {
        mpin_setup_token: mpinSetupTokenRef.current,
        mpin,
        confirm_mpin: confirmMpin,
      },
      auth: false,
    });
    mpinSetupTokenRef.current = null;
    setTokens({ access: result.access, refresh: result.refresh });
    const normalized = normalizeUser(result.user);
    persistUser(normalized);
    return normalized;
  };

  /** Mid-session re-verification for sensitive actions (Opening/Closing Stock save, Adjustments, ...). */
  const verifyMpin = async (mpin) => {
    const result = await apiRequest("/auth/verify-mpin/", {
      method: "POST",
      body: { mpin },
    });
    return result.valid;
  };

  const changePassword = (oldPassword, newPassword, confirmNewPassword) =>
    apiRequest("/auth/change-password/", {
      method: "POST",
      body: { old_password: oldPassword, new_password: newPassword, confirm_new_password: confirmNewPassword },
    });

  const changeMpin = (currentMpin, newMpin, confirmNewMpin) =>
    apiRequest("/auth/change-mpin/", {
      method: "POST",
      body: { current_mpin: currentMpin, new_mpin: newMpin, confirm_new_mpin: confirmNewMpin },
    });

  /** Self-edit of full_name/email — persists to the backend and updates the
   * shared user object so Navbar, greetings, etc. reflect it immediately,
   * without needing a page refresh. */
  const updateProfile = async (fullName, email) => {
    const result = await apiRequest("/profile/", {
      method: "PATCH",
      body: { full_name: fullName, email },
    });
    const normalized = normalizeUser(result);
    persistUser(normalized);
    return normalized;
  };

  const logout = () => {
    const raw = localStorage.getItem("luxora_tokens");
    const refresh = raw ? JSON.parse(raw)?.refresh : null;

    // Clear local session immediately so navigation to /login is instant —
    // blacklisting the refresh token server-side is best-effort in the background.
    clearTokens();
    setUser(null);
    localStorage.removeItem(USER_KEY);

    if (refresh) {
      apiRequest("/auth/logout/", { method: "POST", body: { refresh }, auth: false }).catch(() => {});
    }
  };

  // apiRequest fires this the moment a request can't be recovered with a
  // refresh (expired session, or an Admin deactivated this account — the
  // refresh endpoint itself now rejects deactivated users). Clearing `user`
  // here is what makes every ProtectedRoute redirect to /login on its own,
  // without each page needing to know anything about auth failures.
  useEffect(() => {
    const onSessionExpired = () => {
      setUser(null);
      localStorage.removeItem(USER_KEY);
    };
    window.addEventListener("auth:session-expired", onSessionExpired);
    return () => window.removeEventListener("auth:session-expired", onSessionExpired);
  }, []);

  // The cached `user` object (branch/role/name — everything pages like
  // Reports, Profile, Items, Opening/Closing Stock read via `user.branch`)
  // is otherwise only ever set at login. If an Admin reassigns this user's
  // branch (or role) while they're already signed in, nothing tells their
  // open session — it silently keeps showing the branch they logged in
  // with, even though branch-scoped pages that hit their own endpoint
  // (Staff Dashboard) already show the correct one. Re-pulling the profile
  // here, on the same 60s cadence Dashboard already polls its own data on,
  // keeps it in sync without every page needing its own refetch.
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    const refresh = () => {
      apiRequest("/profile/")
        .then((result) => {
          if (!cancelled) persistUser(normalizeUser(result));
        })
        .catch(() => {});
    };
    refresh();
    const interval = setInterval(refresh, 60000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user?.id]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        checkPhone,
        loginWithPassword,
        forgotMpin,
        loginWithMpin,
        setMpin,
        verifyMpin,
        changePassword,
        changeMpin,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
