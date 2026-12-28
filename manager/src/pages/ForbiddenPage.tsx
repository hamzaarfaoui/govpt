import React from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n";

export const ForbiddenPage: React.FC = () => {
  const { t } = useI18n();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
      <h1 className="text-3xl font-bold text-slate-900 mb-2">{t("COMMON.FORBIDDEN_TITLE")}</h1>
      <p className="text-sm text-slate-600 mb-4">
        {t("COMMON.FORBIDDEN_CONTENT")}
      </p>
      <Link to="/dashboard" className="text-sm font-medium text-blue-600 hover:underline">
        {t("COMMON.BACK_TO_DASHBOARD")}
      </Link>
    </div>
  );
};