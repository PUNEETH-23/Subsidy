import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

type User = {
  farmer_id: string;
  role: 'farmer' | 'admin';
  full_name?: string;
  username?: string;
  kyc_status: 'pending' | 'ocr_submitted' | 'verified' | 'failed' | 'manual_review';
};

type AuthCtx = {
  user: User | null;
  login: (phone: string, password: string) => Promise<User>;
  logout: () => void;
  loading: boolean;
  updateUser: (fields: Partial<User>) => void;
};

const Ctx = createContext<AuthCtx | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const stored = localStorage.getItem('user');
    if (token && stored) {
      try {
        setUser(JSON.parse(stored));
      } catch {
        localStorage.removeItem('user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (phone: string, password: string) => {
    const form = new URLSearchParams();
    form.append('username', phone);
    form.append('password', password);
    const { data } = await api.post('/auth/login', form, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    const u: User = { 
      farmer_id: data.farmer_id, 
      role: data.role, 
      kyc_status: data.kyc_status || 'pending' 
    };
    localStorage.setItem('token', data.access_token);
    localStorage.setItem('user', JSON.stringify(u));
    setUser(u);
    return u;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const updateUser = (fields: Partial<User>) => {
    setUser(prev => {
      if (!prev) return null;
      const next = { ...prev, ...fields };
      localStorage.setItem('user', JSON.stringify(next));
      return next;
    });
  };

  return <Ctx.Provider value={{ user, login, logout, loading, updateUser }}>{children}</Ctx.Provider>;
};

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth used outside AuthProvider');
  return c;
};

