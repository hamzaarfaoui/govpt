import { useCallback, useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { organizationsApi } from "../api/organizations";
import { rolesApi } from "../api/roles";
import { usersApi } from "../api/users";
import { useAuth } from "../auth/AuthContext";
import { UserFormModal } from "../components/users/UserFormModal";
import { useI18n } from "../i18n";
import type { OrganizationItem } from "../types/organization";
import type { RoleItem } from "../types/role";
import type {
  UserCreatePayload,
  UserItem,
  UserUpdatePayload,
} from "../types/user";

export function UsersPage() {
  const { t } = useI18n();
  const { user: currentUser } = useAuth();
  const userOrgId = currentUser?.organization_id ?? null;
  const isOrgScoped = userOrgId !== null;

  const [users, setUsers] = useState<UserItem[]>([]);
  const [page, setPage] = useState(1);
  const [perPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<boolean | "">("");

  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);
  const [organizationFilter, setOrganizationFilter] = useState<number | "">("");

  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);
  const [roleFilter, setRoleFilter] = useState<number | "">("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isOrgScoped) {
      setOrganizations([]);
      return;
    }
    let cancelled = false;
    setLoadingOrgs(true);
    organizationsApi
      .listOptions()
      .then((list) => {
        if (!cancelled) setOrganizations(list);
      })
      .catch(() => {
        if (!cancelled) setOrganizations([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrgs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOrgScoped]);

  useEffect(() => {
    if (isOrgScoped) {
      setRoles([]);
      return;
    }
    let cancelled = false;
    setLoadingRoles(true);

    const request = organizationFilter
      ? rolesApi.listByOrganization(Number(organizationFilter))
      : rolesApi.list({ page: 1, per_page: 100 }).then((res) => res.items ?? []);

    request
      .then((list) => {
        if (!cancelled) setRoles(list);
      })
      .catch(() => {
        if (!cancelled) setRoles([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingRoles(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOrgScoped, organizationFilter]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await usersApi.list({
        page,
        per_page: perPage,
        search: search || undefined,
        active: activeFilter,
        organization_id: isOrgScoped ? userOrgId : organizationFilter,
        role_id: isOrgScoped ? "" : roleFilter,
        sort_by: "id",
        sort_desc: true,
      });
      setUsers(data.items ?? []);
      setTotal(data.meta?.total ?? 0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("USER.LOAD_ERROR"));
    } finally {
      setLoading(false);
    }
  }, [
    page,
    perPage,
    search,
    activeFilter,
    isOrgScoped,
    userOrgId,
    organizationFilter,
    roleFilter,
    t,
  ]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  }

  function handleOrganizationChange(value: string) {
    setPage(1);
    setOrganizationFilter(value ? Number(value) : "");
    setRoleFilter("");
  }

  function getOrganizationName(orgId: number | null): string {
    if (orgId === null || orgId === undefined) return "—";
    const found = organizations.find((o) => o.id === orgId);
    return found ? found.name : `#${orgId}`;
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
      setFormError(err instanceof Error ? err.message : t("USER.SAVE_ERROR"));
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
      setError(err instanceof Error ? err.message : t("USER.STATUS_ERROR"));
    }
  }

  async function handleDelete(user: UserItem) {
    const label = `${user.firstname ?? ""} ${user.lastname ?? ""}`.trim() || user.email;
    if (!window.confirm(t("USER.DELETE_CONFIRM", { label }))) return;

    setError(null);
    try {
      await usersApi.delete(user.id, true);
      await loadUsers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("USER.DELETE_ERROR"));
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const colSpan = isOrgScoped ? 6 : 7;

  return (
    <div className="panel-card">
      <div className="page-header">
        <div>
          <h1 className="panel-title">{t("USER.TITLE")}</h1>
          <p className="panel-text">{t("USER.MANAGE_USERS", { total })}</p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreateModal}>
          + {t("USER.NEW")}
        </button>
      </div>

      <form className="toolbar-row" onSubmit={handleSearchSubmit}>
        <input
          type="text"
          className="form-input toolbar-search"
          placeholder={`${t("COMMON.SEARCH")} (${t("USER.SEARCH_PLACEHOLDER")})...`}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        {!isOrgScoped && (
          <>
            <select
              className="form-input toolbar-select"
              value={String(organizationFilter)}
              onChange={(e) => handleOrganizationChange(e.target.value)}
              disabled={loadingOrgs}
            >
              <option value="">
                {loadingOrgs ? "Chargement organisations..." : "Toutes les organisations"}
              </option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>

            <select
              className="form-input toolbar-select"
              value={String(roleFilter)}
              onChange={(e) => {
                const val = e.target.value;
                setPage(1);
                setRoleFilter(val ? Number(val) : "");
              }}
              disabled={loadingRoles}
            >
              <option value="">
                {loadingRoles ? "Chargement rôles..." : "Tous les rôles"}
              </option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </>
        )}

        <select
          className="form-input toolbar-select"
          value={String(activeFilter)}
          onChange={(e) => {
            const val = e.target.value;
            setPage(1);
            setActiveFilter(val === "" ? "" : val === "true");
          }}
        >
          <option value="">{t("USER.ALL_STATUSES")}</option>
          <option value="true">{t("USER.ACTIVE_PLURAL")}</option>
          <option value="false">{t("USER.INACTIVE_PLURAL")}</option>
        </select>

        <button type="submit" className="btn-secondary">
          {t("COMMON.FILTER")}
        </button>
      </form>

      {error && <div className="login-error">{error}</div>}

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t("USER.USER")}</th>
              {!isOrgScoped && <th>{t("USER.ORGANIZATION")}</th>}
              <th>{t("USER.EMAIL")}</th>
              <th>{t("USER.PHONE")}</th>
              <th>{t("USER.ROLE")}</th>
              <th>{t("COMMON.STATUS")}</th>
              <th>{t("COMMON.ACTIONS")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={colSpan} className="table-empty">{t("COMMON.LOADING")}</td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="table-empty">{t("USER.NO_RESULTS")}</td>
              </tr>
            ) : (
              users.map((u) => {
                const fullName = `${u.firstname ?? ""} ${u.lastname ?? ""}`.trim() || "—";
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="cell-main">{fullName}</div>
                      {u.company_name && <div className="cell-sub">{u.company_name}</div>}
                    </td>
                    {!isOrgScoped && <td>{getOrganizationName(u.organization_id)}</td>}
                    <td>{u.email}</td>
                    <td>{u.phone || "—"}</td>
                    <td>
                      {u.roles?.length
                        ? u.roles.map((r) => r.name).join(", ")
                        : u.is_staff
                        ? t("USER.STAFF")
                        : "—"}
                    </td>
                    <td>
                      <span
                        className={`status-badge ${
                          u.active ? "status-badge--active" : "status-badge--inactive"
                        }`}
                      >
                        {u.active ? t("COMMON.ACTIVE") : t("COMMON.INACTIVE")}
                      </span>
                    </td>
                    <td className="actions-cell">
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => openEditModal(u)}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.active ? t("USER.DEACTIVATE") : t("USER.ACTIVATE")}
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-sm"
                        onClick={() => handleDelete(u)}
                      >
                        <Trash2 size={16} />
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
          {t("USER.PAGE_SUMMARY", { page, totalPages })}
        </span>
        <div className="pagination-buttons">
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            {t("COMMON.PREVIOUS")}
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            {t("COMMON.NEXT")}
          </button>
        </div>
      </div>

      <UserFormModal
        isOpen={modalOpen}
        user={editingUser}
        lockedOrganizationId={userOrgId}
        submitting={submitting}
        errorMessage={formError}
        onClose={() => setModalOpen(false)}
        onSubmit={handleFormSubmit}
      />
    </div>
  );
}