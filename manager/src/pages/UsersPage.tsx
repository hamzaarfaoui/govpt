import { useCallback, useEffect, useState } from "react";
import { usersApi } from "../api/users";
import { UserFormModal } from "../components/users/UserFormModal";
import type {
  UserCreatePayload,
  UserItem,
  UserUpdatePayload,
} from "../types/user";

export function UsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [page, setPage] = useState(1);
  const [perPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<boolean | "">("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await usersApi.list({
        page,
        per_page: perPage,
        search: search || undefined,
        active: activeFilter,
        sort_by: "id",
        sort_desc: true,
      });
      setUsers(data.items ?? []);
      setTotal(data.meta?.total ?? 0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erreur lors du chargement des utilisateurs");
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, activeFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  }

  function openCreateModal() {
    setEditingUser(null);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(user: UserItem) {
    setEditingUser(user);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleFormSubmit(
    payload: UserCreatePayload | UserUpdatePayload,
    userId?: number
  ) {
    setSubmitting(true);
    setFormError(null);
    try {
      if (userId !== undefined) {
        await usersApi.update(userId, payload as UserUpdatePayload);
      } else {
        await usersApi.create(payload as UserCreatePayload);
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Erreur lors de l'enregistrement");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(user: UserItem) {
    setError(null);
    try {
      await usersApi.update(user.id, { active: !user.active });
      await loadUsers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Impossible de changer le statut");
    }
  }

  async function handleDelete(user: UserItem) {
    const label = `${user.firstname ?? ""} ${user.lastname ?? ""}`.trim() || user.email;
    if (!window.confirm(`Supprimer l'utilisateur « ${label} » ?`)) return;

    setError(null);
    try {
      await usersApi.delete(user.id, true);
      await loadUsers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Impossible de supprimer l'utilisateur");
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div className="panel-card">
      <div className="page-header">
        <div>
          <h1 className="panel-title">Utilisateurs</h1>
          <p className="panel-text">Gestion des comptes utilisateurs ({total} au total)</p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreateModal}>
          + Nouvel utilisateur
        </button>
      </div>

      <form className="toolbar-row" onSubmit={handleSearchSubmit}>
        <input
          type="text"
          className="form-input toolbar-search"
          placeholder="Rechercher (nom, prénom, e-mail, entreprise, téléphone)..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        <select
          className="form-input toolbar-select"
          value={String(activeFilter)}
          onChange={(e) => {
            const val = e.target.value;
            setPage(1);
            setActiveFilter(val === "" ? "" : val === "true");
          }}
        >
          <option value="">Tous les statuts</option>
          <option value="true">Actifs</option>
          <option value="false">Inactifs</option>
        </select>

        <button type="submit" className="btn-secondary">
          Filtrer
        </button>
      </form>

      {error && <div className="login-error">{error}</div>}

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Utilisateur</th>
              <th>E-mail</th>
              <th>Téléphone</th>
              <th>Rôles</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="table-empty">Chargement...</td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={7} className="table-empty">Aucun utilisateur trouvé.</td>
              </tr>
            ) : (
              users.map((u) => {
                const fullName = `${u.firstname ?? ""} ${u.lastname ?? ""}`.trim() || "—";
                return (
                  <tr key={u.id}>
                    <td>{u.id}</td>
                    <td>
                      <div className="cell-main">{fullName}</div>
                      {u.company_name && <div className="cell-sub">{u.company_name}</div>}
                    </td>
                    <td>{u.email}</td>
                    <td>{u.phone || "—"}</td>
                    <td>
                      {u.roles?.length
                        ? u.roles.map((r) => r.name).join(", ")
                        : u.is_staff
                        ? "Staff"
                        : "—"}
                    </td>
                    <td>
                      <span className={`status-badge ${u.active ? "status-badge--active" : "status-badge--inactive"}`}>
                        {u.active ? "Actif" : "Inactif"}
                      </span>
                    </td>
                    <td className="actions-cell">
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => openEditModal(u)}
                      >
                        Éditer
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.active ? "Désactiver" : "Activer"}
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-sm"
                        onClick={() => handleDelete(u)}
                      >
                        Supprimer
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="pagination-bar">
        <span className="panel-text">
          Page {page} sur {totalPages}
        </span>
        <div className="pagination-buttons">
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Précédent
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Suivant
          </button>
        </div>
      </div>

      <UserFormModal
        isOpen={modalOpen}
        user={editingUser}
        submitting={submitting}
        errorMessage={formError}
        onClose={() => setModalOpen(false)}
        onSubmit={handleFormSubmit}
      />
    </div>
  );
}