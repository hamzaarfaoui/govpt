import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { PERMISSIONS } from "./config/rbac";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { ForbiddenPage } from "./pages/ForbiddenPage";
import { LoginPage } from "./pages/LoginPage";
import { RolesPage } from "./pages/RolesPage";
import { UsersPage } from "./pages/UsersPage";
import { OrganizationsPage } from "./pages/OrganizationsPage";
import { LocationsPage } from "./pages/LocationsPage";
import { AuctionsPage } from "./pages/AuctionsPage";
import { ContactsPage } from "./pages/ContactsPage";
import { PropertiesPage } from "./pages/PropertiesPage";
import { CrmPage } from "./pages/CrmPage";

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
                element={<ProtectedRoute requiredPermissions={[PERMISSIONS.VIEW_MODULE_USERS]} />}
              >
                <Route path="/users" element={<UsersPage />} />
              </Route>

              <Route
                element={<ProtectedRoute requiredPermissions={[PERMISSIONS.VIEW_MODULE_ROLES]} />}
              >
                <Route path="/roles" element={<RolesPage />} />
              </Route>

              <Route
                element={<ProtectedRoute requiredPermissions={[PERMISSIONS.VIEW_MODULE_ORGANIZATIONS]} />}
              >
                <Route path="/organizations" element={<OrganizationsPage />} />
              </Route>

              <Route
                element={<ProtectedRoute requiredPermissions={[PERMISSIONS.VIEW_MODULE_LOCATIONS]} />}
              >
                <Route path="/locations" element={<LocationsPage />} />
              </Route>

              <Route
                element={<ProtectedRoute requiredPermissions={[PERMISSIONS.VIEW_MODULE_AUCTIONS]} />}
              >
                <Route path="/auctions" element={<AuctionsPage />} />
              </Route>

              <Route
                element={<ProtectedRoute requiredPermissions={[PERMISSIONS.VIEW_MODULE_CONTACTS]} />}
              >
                <Route path="/contacts" element={<ContactsPage />} />
              </Route>

              <Route
                element={<ProtectedRoute requiredPermissions={[PERMISSIONS.VIEW_MODULE_PROPERTIES]} />}
              >
                <Route path="/properties" element={<PropertiesPage />} />
              </Route>
              <Route
                element={<ProtectedRoute requiredPermissions={[PERMISSIONS.VIEW_MODULE_CRM]} />}
              >
                <Route path="/crm" element={<CrmPage />} />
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