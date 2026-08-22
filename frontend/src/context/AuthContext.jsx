import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../api/auth';

const AuthContext = createContext(null);

export const DEMO_USERS = [
  { label: 'Admin (Main)', username: 'admin', password: 'admin123', role: 'admin', description: 'Full access: create exams, assemble papers, allocate, generate OTPs' },
  { label: 'Central Admin — Physics', username: 'ca_physics', password: 'central123', role: 'central_admin', description: 'Upload Physics questions (encrypted, isolated)' },
  { label: 'Central Admin — Chemistry', username: 'ca_chemistry', password: 'central123', role: 'central_admin', description: 'Upload Chemistry questions (encrypted, isolated)' },
  { label: 'Central Admin — Maths', username: 'ca_maths', password: 'central123', role: 'central_admin', description: 'Upload Mathematics questions (encrypted, isolated)' },
  { label: 'Central Admin — English', username: 'ca_english', password: 'central123', role: 'central_admin', description: 'Upload English questions (encrypted, isolated)' },
  { label: 'Central Admin — Reasoning', username: 'ca_reasoning', password: 'central123', role: 'central_admin', description: 'Upload Reasoning questions (encrypted, isolated)' },
  { label: 'Invigilator', username: 'invigilator1', password: 'invig123', role: 'invigilator', description: 'OTP-verified exam launch & live cheat monitoring' },
  { label: 'Student 1 (Aarav)', username: 'student1', password: 'student123', role: 'candidate', description: 'Candidate — takes allocated paper in secure mode' },
  { label: 'Student 2 (Priya)', username: 'student2', password: 'student123', role: 'candidate', description: 'Candidate — different paper set allocation' }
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
