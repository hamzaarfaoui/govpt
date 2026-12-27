import React from "react";
import { useAuth } from "../auth/AuthContext";
import { LanguageSwitcher } from "../components/common/LanguageSwitcher";
import { useI18n } from "../i18n";

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useI18n();

  return (
    <div className="panel-card">
      <h1 className="panel-title">
        {t("COMMON.WELCOME")}
      </h1>
      <p className="panel-text">
        {t("COMMON.DASHBOARD_DESCRIPTION")}.
      </p>
    </div>
  );
};