/**
 * AuthContext — React context for authentication state management.
 * Stores user session, provides login/logout, and gate-keeps protected routes.
 */
import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi, setToken, removeToken } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('battery_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const login = async (username, pinCode) => {
    setLoading(true);
    setError(null);
    try {
      const data = await authApi.login(username, pinCode);
      setToken(data.access_token, data.refresh_token);
      const userData = {
        id: data.worker_id,
        name: data.name,
        role: data.role,
      };
      localStorage.setItem('battery_user', JSON.stringify(userData));
      setUser(userData);
      return userData;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    removeToken();
    localStorage.removeItem('battery_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, error }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
