import React from "react";
import { Link } from "react-router-dom";

export const ForbiddenPage: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
      <h1 className="text-3xl font-bold text-slate-900 mb-2">403 — Accès refusé</h1>
      <p className="text-sm text-slate-600 mb-4">
        Vous n'avez pas les permissions nécessaires pour accéder à cette ressource.
      </p>
      <Link to="/dashboard" className="text-sm font-medium text-blue-600 hover:underline">
        Retour au tableau de bord
      </Link>
    </div>
  );
};