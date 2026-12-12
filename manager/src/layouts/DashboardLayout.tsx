import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { env } from "../config/env";
import { SIDEBAR_ITEMS } from "../config/navigation";

export const DashboardLayout: React.FC = () => {
  const { user, hasPermission, logout } = useAuth();

  const visibleItems = SIDEBAR_ITEMS.filter((item) =>
    hasPermission(item.requiredPermissions)
  );

  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div>
          <div className="sidebar-brand">{env.appName}</div>

          <nav className="sidebar-nav">
            {visibleItems.map((item) =>
              item.comingSoon ? (
                <div
                  key={item.key}
                  className="sidebar-item--disabled"
                  title="Module à activer prochainement"
                >
                  <span>{item.label}</span>
                  <span className="sidebar-badge">Bientôt</span>
                </div>
              ) : (
                <NavLink
                  key={item.key}
                  to={item.path}
                  className={({ isActive }) =>
                    isActive ? "sidebar-link sidebar-link--active" : "sidebar-link"
                  }
                >
                  {item.label}
                </NavLink>
              )
            )}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user">{user?.full_name || user?.email}</div>
          <button type="button" onClick={logout} className="btn-logout">
            Déconnexion
          </button>
        </div>
      </aside>

      <div className="dashboard-main-wrapper">
        <header className="topbar">
          <span>Administration</span>
          <span>{user?.email}</span>
        </header>

        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};