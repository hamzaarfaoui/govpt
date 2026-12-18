import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { PermissionKey } from "../config/rbac";
import { useAuth } from "./AuthContext";

interface ProtectedRouteProps {
  requiredPermissions?: PermissionKey[];
  allowedRoles?: string[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  requiredPermissions,
  allowedRoles,
}) => {
  const { isAuthenticated, isLoading, hasPermission, hasRole } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <div className="p-6 text-sm text-slate-600">Vérification de la session...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!hasPermission(requiredPermissions) || !hasRole(allowedRoles)) {
    return <Navigate to="/403" replace />;
  }

  return <Outlet />;
};