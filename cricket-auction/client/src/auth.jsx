import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const TOKEN_KEY = 'cricketAuctionToken';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On load, if we have a saved token, confirm it's still valid.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) { setLoading(false); return; }
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false));
  }, []);

  // `identifier` may be an email (owners/admins) or a username (team owners).
  async function login(identifier, password) {
    const d = await api('/auth/login', { method: 'POST', body: { identifier, password }, auth: false });
    localStorage.setItem(TOKEN_KEY, d.token);
    setUser(d.user);
  }
  async function register(name, email, password) {
    const d = await api('/auth/register', { method: 'POST', body: { name, email, password }, auth: false });
    localStorage.setItem(TOKEN_KEY, d.token);
    setUser(d.user);
  }
  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }
  const token = () => localStorage.getItem(TOKEN_KEY);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
