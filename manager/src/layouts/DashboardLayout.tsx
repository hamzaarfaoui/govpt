import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { LanguageSwitcher } from "../components/common/LanguageSwitcher";
import { env } from "../config/env";
import { SIDEBAR_ITEMS } from "../config/navigation";
import { useI18n } from "../i18n";

export const DashboardLayout: React.FC = () => {
  const { user, hasPermission, logout } = useAuth();
  const { t } = useI18n();

  const visibleItems = SIDEBAR_ITEMS.filter((item) =>
    hasPermission(item.requiredPermissions)
  );

  const getNavLabel = (item: (typeof SIDEBAR_ITEMS)[number]): string => {
    const key = item.labelKey;
    if (!key) return item.label;
    const translated = t(key);
    return translated === key ? item.label : translated;
  };

  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div>
          <div className="sidebar-brand">
            <img
              src="/vpt-logo-full.svg"
              alt={env.appName}
              className="sidebar-logo"
            />
          </div>

          <nav className="sidebar-nav">
            {visibleItems.map((item) =>
              item.comingSoon ? (
                <div
                  key={item.key}
                  className="sidebar-item--disabled"
                  title={t("COMMON.COMING_SOON_TITLE")}
                >
                  <span>{getNavLabel(item)}</span>
                  <span className="sidebar-badge">{t("COMMON.COMING_SOON")}</span>
                </div>
              ) : (
                <NavLink
                  key={item.key}
                  to={item.path}
                  className={({ isActive }) =>
                    isActive ? "sidebar-link sidebar-link--active" : "sidebar-link"
                  }
                >
                  {getNavLabel(item)}
                </NavLink>
              )
            )}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user">{user?.full_name || user?.email}</div>
          <button type="button" onClick={logout} className="btn-logout">
            {t("COMMON.LOGOUT")}
          </button>
        </div>
      </aside>

      <div className="dashboard-main-wrapper">
        <header className="topbar">
          <span>{t("COMMON.ADMINISTRATION")}</span>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <span>{user?.email}</span>
            <LanguageSwitcher />
          </div>
        </header>

        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};