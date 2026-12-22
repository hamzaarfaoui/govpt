import React, { type FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { LanguageSwitcher } from "../components/common/LanguageSwitcher";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { env } from "../config/env";
import { useI18n } from "../i18n";

export const LoginPage: React.FC = () => {
  const { t } = useI18n();
  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const redirectTo =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    "/dashboard";

  if (!isLoading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError(t("COMMON.INVALID_CREDENTIALS"));
      } else if (err instanceof ApiError && err.status === 403) {
        setError(t("COMMON.AUTH_FORBIDDEN"));
      } else {
        setError(t("COMMON.AUTH_SERVER_ERROR"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <form onSubmit={handleSubmit} className="login-card">
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" }}>
            <div>
              <h1 className="login-title">{env.appName}</h1>
              <p className="login-subtitle">{t("COMMON.LOGIN_SUBTITLE")}</p>
            </div>
            <LanguageSwitcher />
          </div>
          <h1 className="login-title">{env.appName}</h1>
          <p className="login-subtitle">{t("COMMON.LOGIN_SUBTITLE")}</p>
        </div>

        {error && <div className="login-error">{error}</div>}

        <div className="form-group">
          <label htmlFor="email" className="form-label">
            {t("COMMON.EMAIL")}
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@govpt.ca"
            className="form-input"
          />
        </div>

        <div className="form-group">
          <label htmlFor="password" className="form-label">
            {t("COMMON.PASSWORD")}
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="form-input"
          />
        </div>

        <button type="submit" disabled={submitting} className="btn-primary">
          {submitting ? t("COMMON.SIGNING_IN") : t("COMMON.SIGN_IN")}
        </button>
      </form>
    </div>
  );
};