import React from 'react';

// ─── Helper ───────────────────────────────────────────────────────
export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// ─── Constants ────────────────────────────────────────────────────
const STORAGE_KEY = 'ics_current_user';

const DUMMY_ADMIN = {
  username: 'admin',
  password: 'admin123',
  name: 'Michael Sonda',
  role: 'Administrator',
  email: 'admin@irigasicerdas.id',
};

const AuthContext = React.createContext(null);

// ─── Provider ─────────────────────────────────────────────────────
export function AuthProvider({ children }) {

  /** Restore session dari localStorage agar refresh tidak logout */
  const [currentUser, setCurrentUser] = React.useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  });

  /** isAuthenticated = turunan dari currentUser, bukan state terpisah */
  const isAuthenticated = Boolean(currentUser);

  /** authView steers which auth screen to show */
  const [authView, setAuthView] = React.useState('login');

  /** Sync currentUser → localStorage */
  React.useEffect(() => {
    if (currentUser) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [currentUser]);

  // ── login ────────────────────────────────────────────────────────
  function login(username, password) {
    if (username === DUMMY_ADMIN.username && password === DUMMY_ADMIN.password) {
      setCurrentUser({
        username: DUMMY_ADMIN.username,
        name: DUMMY_ADMIN.name,
        role: DUMMY_ADMIN.role,
        email: DUMMY_ADMIN.email,
      });
      return { ok: true };
    }
    return { ok: false, error: 'Username atau password salah.' };
  }

  // ── register ─────────────────────────────────────────────────────
  function register(username, email, password) {
    const formattedName = username
      .split(/[\s_\-]+/)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');

    const user = {
      username,
      name: formattedName,
      role: 'Operator',
      email: email || `${username}@irigasicerdas.id`,
    };
    // Store user now so session is ready when SuccessScreen → enterApp
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    setCurrentUser(user);
    setAuthView('loading');
    setTimeout(() => setAuthView('success'), 1800);
  }

  // ── enterApp — called by SuccessScreen ───────────────────────────
  // currentUser already set; isAuthenticated = true automatically.
  // Just a no-op to satisfy the prop contract.
  function enterApp() { /* isAuthenticated derives from currentUser */ }

  // ── updateUser — for Settings sync ──────────────────────────────
  function updateUser(patch) {
    setCurrentUser(prev => prev ? { ...prev, ...patch } : prev);
  }

  // ── logout ───────────────────────────────────────────────────────
  function logout() {
    setCurrentUser(null);
    setAuthView('login');
  }

  return (
    <AuthContext.Provider value={{
      isAuthenticated, currentUser,
      authView, setAuthView,
      login, register, enterApp, logout, updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────
export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
