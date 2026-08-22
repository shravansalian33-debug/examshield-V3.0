import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../api/auth';

const AuthContext = createContext(null);

export const DEMO_USERS = [
  { label: 'Admin (System)', username: 'admin', password: 'admin123', role: 'admin', description: 'Full access to lifecycle, audit, and anomaly center' },
  { label: 'Examiner (Dr. Priya)', username: 'examiner1', password: 'examiner123', role: 'examiner', description: 'Question creation, paper generation & review' },
  { label: 'Center Admin (Delhi)', username: 'center_admin1', password: 'center123', role: 'center_admin', description: 'Physical paper issuance & offline answer-sheet scans' },
  { label: 'Candidate 1 (Aarav)', username: 'candidate1', password: 'candidate123', role: 'candidate', description: 'Online exam taker & submission test' },
  { label: 'Candidate 11 (Planted)', username: 'candidate11', password: 'candidate123', role: 'candidate', description: 'Simulated collusion participant' }
];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize from storage or /me
  useEffect(() => {
    async function initAuth() {
      const token = localStorage.getItem('examshield_token');
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await authApi.getMe();
        if (res && res.user) {
          setUser(res.user);
        } else {
          localStorage.removeItem('examshield_token');
        }
      } catch (err) {
        console.warn('Session expired or invalid:', err.message);
        localStorage.removeItem('examshield_token');
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    initAuth();
  }, []);

  const login = async (username, password) => {
    setLoading(true);
    try {
      const res = await authApi.login(username, password);
      if (res && res.token) {
        localStorage.setItem('examshield_token', res.token);
        setUser(res.user);
        return { success: true, user: res.user };
      }
      return { success: false, message: 'Invalid response from server' };
    } catch (err) {
      return { success: false, message: err.message || 'Login failed' };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (e) {
      // ignore
    } finally {
      localStorage.removeItem('examshield_token');
      setUser(null);
    }
  };

  const switchRole = async (demoUser) => {
    return login(demoUser.username, demoUser.password);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, switchRole, DEMO_USERS }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
