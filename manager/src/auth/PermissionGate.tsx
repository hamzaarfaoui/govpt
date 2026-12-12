import React from "react";
import type { PermissionKey } from "../config/rbac";
import { useAuth } from "./AuthContext";

interface PermissionGateProps {
  permissions?: PermissionKey[];
  roles?: string[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const PermissionGate: React.FC<PermissionGateProps> = ({
  permissions,
  roles,
  fallback = null,
  children,
}) => {
  const { hasPermission, hasRole } = useAuth();

  if (!hasPermission(permissions) || !hasRole(roles)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};