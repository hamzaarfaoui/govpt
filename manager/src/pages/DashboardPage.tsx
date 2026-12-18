import React from "react";
import { useAuth } from "../auth/AuthContext";

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="panel-card">
      <h1 className="panel-title">
        Bienvenue{user?.full_name ? `, ${user.full_name}` : ""}
      </h1>
      <p className="panel-text">
        Sélectionnez un module dans la barre latérale pour démarrer.
      </p>
    </div>
  );
};