import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError, apiRequest } from "../api/client";
import type { PermissionKey } from "../config/rbac";
import { tokenStorage } from "./tokenStorage";

export interface CurrentUser {
  id: number | string;
  email: string;
  full_name?: string | null;
  is_staff?: boolean;
  is_superuser?: boolean;
  organization_id?: number | null;
  roles?: string[];
  permissions?: PermissionKey[];
}

interface LoginResponse {
  access_token: string;
  user?: CurrentUser;
}

interface AuthContextValue {
  user: CurrentUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (required?: PermissionKey[]) => boolean;
  hasRole: (allowedRoles?: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const me = await apiRequest<CurrentUser>("/auth/me", { method: "GET" }, false);
      setUser(me);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        tokenStorage.clear();
      }
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<LoginResponse>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email, password }),
        },
        false
      );
      tokenStorage.setAccessToken(data.access_token);
      if (data.user) {
        setUser(data.user);
      } else {
        await loadMe();
      }
    },
    [loadMe]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" }, false);
    } catch {
      // Ignorer les erreurs réseau lors de la déconnexion locale
    } finally {
      tokenStorage.clear();
      setUser(null);
    }
  }, []);

  const hasPermission = useCallback(
    (required?: PermissionKey[]) => {
      if (!required || required.length === 0) return true;
      if (!user) return false;
      if (user.is_staff || user.is_superuser) return true;
      const owned = new Set(user.permissions ?? []);
      return required.some((perm) => owned.has(perm));
    },
    [user]
  );

  const hasRole = useCallback(
    (allowedRoles?: string[]) => {
      if (!allowedRoles || allowedRoles.length === 0) return true;
      if (!user) return false;
      if (user.is_staff || user.is_superuser) return true;
      const owned = new Set(user.roles ?? []);
      return allowedRoles.some((role) => owned.has(role));
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      logout,
      hasPermission,
      hasRole,
    }),
    [user, isLoading, login, logout, hasPermission, hasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth doit être utilisé à l'intérieur d'un AuthProvider");
  }
  return ctx;
}