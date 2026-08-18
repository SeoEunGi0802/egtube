import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserStatus } from '../types';
import { apiClient } from '../api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isPendingApproval: boolean;
  isSuspended: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('egtube_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('egtube_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [revokedStatus, setRevokedStatus] = useState<UserStatus | null>(null);

  const logout = useCallback(() => {
    localStorage.removeItem('egtube_token');
    localStorage.removeItem('egtube_user');
    setToken(null);
    setUser(null);
    setRevokedStatus(null);
  }, []);

  const login = (newToken: string, newUser: User) => {
    localStorage.setItem('egtube_token', newToken);
    localStorage.setItem('egtube_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setRevokedStatus(null);
  };

  const refreshUser = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    try {
      const response = await apiClient.get<User>('/auth/me');
      setUser(response.data);
      localStorage.setItem('egtube_user', JSON.stringify(response.data));
      setRevokedStatus(null);
    } catch (err: any) {
      if (err.response?.status === 403 && err.response?.headers['x-user-status']) {
        const s = err.response.headers['x-user-status'] as UserStatus;
        setRevokedStatus(s);
      } else if (err.response?.status === 401) {
        logout();
      }
    } finally {
      setIsLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    refreshUser();

    const handleAuthChange = () => {
      logout();
    };

    const handleStatusRevoked = (e: any) => {
      if (e.detail?.status) {
        setRevokedStatus(e.detail.status);
      }
    };

    window.addEventListener('egtube-auth-changed', handleAuthChange);
    window.addEventListener('egtube-status-revoked', handleStatusRevoked);

    return () => {
      window.removeEventListener('egtube-auth-changed', handleAuthChange);
      window.removeEventListener('egtube-status-revoked', handleStatusRevoked);
    };
  }, [refreshUser, logout]);

  const isPendingApproval = user?.status === 'PENDING' || revokedStatus === 'PENDING';
  const isSuspended = user?.status === 'SUSPENDED' || revokedStatus === 'SUSPENDED';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isPendingApproval,
        isSuspended,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
