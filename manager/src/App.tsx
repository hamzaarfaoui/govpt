import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { PERMISSIONS } from "./config/rbac";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { ForbiddenPage } from "./pages/ForbiddenPage";
import { LoginPage } from "./pages/LoginPage";
import { UsersPage } from "./pages/UsersPage";

const UsersPlaceholderPage: React.FC = () => (
  <div style={{ backgroundColor: "#fff", padding: "1.5rem", borderRadius: "0.75rem" }}>
    <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Module Utilisateurs</h1>
    <p style={{ color: "#64748b", fontSize: "0.9rem" }}>Prêt pour l'étape 4 (CRUD Users).</p>
  </div>
);

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/403" element={<ForbiddenPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route
                element={<ProtectedRoute requiredPermissions={[PERMISSIONS.VIEW_USERS]} />}
              >
                <Route path="/users" element={<UsersPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;