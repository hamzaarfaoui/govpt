import { useCallback, useEffect, useState, type FormEvent } from "react";
import { organizationsApi } from "../api/organizations";
import { rolesApi } from "../api/roles";
import { RoleFormModal } from "../components/roles/RoleFormModal";
import { useI18n } from "../i18n";
import type { OrganizationItem } from "../types/organization";
import type { RoleCreatePayload, RoleItem, RoleUpdatePayload } from "../types/role";

interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const anyErr = err as { message?: string; detail?: string; data?: { detail?: string } };
    if (typeof anyErr.detail === "string" && anyErr.detail.trim()) return anyErr.detail;
    if (typeof anyErr.data?.detail === "string" && anyErr.data.detail.trim()) {
      return anyErr.data.detail;
    }
    if (typeof anyErr.message === "string" && anyErr.message.trim()) return anyErr.message;
  }
  return fallback;
}

export function RolesPage() {
  const { t } = useI18n();

  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedOrgId, setSelectedOrgId] = useState<number | "">("");

  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    organizationsApi
      .listOptions()
      .then((list) => {
        if (!cancelled) setOrganizations(list);
      })
      .catch(() => {
        if (!cancelled) setOrganizations([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const fetchRoles = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setPageError(null);
      try {
        const res = await rolesApi.list({
          page: targetPage,
          per_page: meta.per_page,
          search: search || undefined,
          organization_id: selectedOrgId === "" ? undefined : Number(selectedOrgId),
        });
        setRoles(res.items ?? []);
        setMeta(
          res.meta ?? {
            page: targetPage,
            per_page: meta.per_page,
            total: (res.items ?? []).length,
            total_pages: 1,
          }
        );
      } catch (err) {
        setPageError(extractErrorMessage(err, "Erreur lors du chargement des rôles."));
      } finally {
        setLoading(false);
      }
    },
    [meta.per_page, search, selectedOrgId]
  );

  useEffect(() => {
    fetchRoles(1);
  }, [fetchRoles]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
  }

  function openCreateModal() {
    setEditingRole(null);
    setModalError(null);
    setActionNotice(null);
    setModalOpen(true);
  }

  async function openEditModal(role: RoleItem) {
    setModalError(null);
    setActionNotice(null);
    setEditingRole(role);
    setModalOpen(true);

    try {
      const fullRole = await rolesApi.getById(role.id);
      setEditingRole(fullRole);
    } catch {
      // Conserve l'objet courant si getById échoue
    }
  }

  function closeModal() {
    if (submitting) return;
    setModalOpen(false);
    setEditingRole(null);
    setModalError(null);
  }

  async function handleModalSubmit(
    payload: RoleCreatePayload | RoleUpdatePayload,
    roleId?: number
  ) {
    setSubmitting(true);
    setModalError(null);
    try {
      if (roleId !== undefined) {
        await rolesApi.update(roleId, payload as RoleUpdatePayload);
        setActionNotice(`${t("ROLE.EDIT")} #${roleId} — ${t("COMMON.UPDATE")}`);
      } else {
        await rolesApi.create(payload as RoleCreatePayload);
        setActionNotice(`${t("ROLE.NEW")} — ${t("COMMON.CREATE")}`);
      }
      setModalOpen(false);
      setEditingRole(null);
      await fetchRoles(meta.page);
    } catch (err) {
      setModalError(extractErrorMessage(err, "Erreur lors de l'enregistrement du rôle."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteRole(role: RoleItem, force = false) {
    if (role.system) {
      setPageError(`Le rôle système '${role.name}' ne peut pas être supprimé.`);
      return;
    }

    const confirmMsg = force
      ? `Forcer la suppression du rôle "${role.name}" ?`
      : `Supprimer le rôle "${role.name}" ?`;

    if (!window.confirm(confirmMsg)) return;

    setDeletingId(role.id);
    setPageError(null);
    setActionNotice(null);

    try {
      await rolesApi.remove(role.id, force);
      setActionNotice(`Rôle "${role.name}" supprimé.`);
      await fetchRoles(meta.page);
    } catch (err) {
      const message = extractErrorMessage(err, "Impossible de supprimer ce rôle.");
      if (!force && message.toLowerCase().includes("utilisateur")) {
        const retryForce = window.confirm(
          `${message}\n\nVoulez-vous forcer la suppression (force=true) ?`
        );
        if (retryForce) {
          setDeletingId(null);
          await handleDeleteRole(role, true);
          return;
        }
      }
      setPageError(message);
    } finally {
      setDeletingId(null);
    }
  }

  function getOrganizationName(orgId?: number | null): string {
    if (orgId === null || orgId === undefined) return t("ROLE.GLOBAL_SYSTEM");
    const found = organizations.find((o) => o.id === orgId);
    return found ? found.name : `${t("ROLE.ORGANIZATION")} #${orgId}`;
  }

  return (
    <div
      className="panel"
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "0.75rem",
        padding: "1.5rem",
        boxShadow: "0 1px 3px rgba(15, 23, 42, 0.06)",
      }}
    >
      <div
        className="panel-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "1.25rem",
          gap: "1rem",
        }}
      >
        <div>
          <h1 className="panel-title" style={{ margin: 0, fontSize: "1.35rem" }}>
            {t("ROLE.TITLE")}
          </h1>
          <p style={{ margin: "0.25rem 0 0", color: "#64748b", fontSize: "0.875rem" }}>
            Gestion des rôles et permissions ({meta.total} au total)
          </p>
        </div>

        <button type="button" className="btn-primary" onClick={openCreateModal}>
          + {t("ROLE.NEW")}
        </button>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="filters-bar"
        style={{
          display: "flex",
          gap: "0.75rem",
          marginBottom: "1.25rem",
          alignItems: "center",
        }}
      >
        <input
          type="text"
          className="form-input"
          style={{ flex: 1 }}
          placeholder={`${t("COMMON.SEARCH")} (${t("ROLE.NAME")})...`}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        <select
          className="form-input"
          style={{ width: "240px" }}
          value={selectedOrgId}
          onChange={(e) => setSelectedOrgId(e.target.value ? Number(e.target.value) : "")}
        >
          <option value="">Toutes les organisations</option>
          {organizations.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>

        <button type="submit" className="btn-secondary">
          {t("COMMON.FILTER")}
        </button>
      </form>

      {actionNotice && (
        <div
          style={{
            backgroundColor: "#ecfdf5",
            color: "#065f46",
            padding: "0.75rem 1rem",
            borderRadius: "0.5rem",
            marginBottom: "1rem",
            fontSize: "0.875rem",
          }}
        >
          {actionNotice}
        </div>
      )}
      {pageError && <div className="login-error">{pageError}</div>}

      <div className="table-responsive" style={{ overflowX: "auto" }}>
        <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>ID</th>
              <th>{t("ROLE.NAME")}</th>
              <th>{t("ROLE.ORGANIZATION")}</th>
              <th>{t("ROLE.EXCERPT")}</th>
              <th>{t("COMMON.PERMISSIONS")}</th>
              <th>{t("COMMON.ACTIONS")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6}>{t("COMMON.LOADING")}</td>
              </tr>
            ) : roles.length === 0 ? (
              <tr>
                <td colSpan={6}>Aucun rôle trouvé.</td>
              </tr>
            ) : (
              roles.map((role) => {
                const permCount = Array.isArray(role.permissions)
                  ? role.permissions.length
                  : role.permission_ids?.length ?? 0;

                return (
                  <tr key={role.id}>
                    <td>{role.id}</td>
                    <td>
                      <strong>{role.name}</strong>
                      {role.system && (
                        <span
                          style={{
                            marginLeft: "0.45rem",
                            padding: "0.15rem 0.45rem",
                            fontSize: "0.72rem",
                            borderRadius: "999px",
                            backgroundColor: "#e2e8f0",
                            color: "#334155",
                          }}
                        >
                          Système
                        </span>
                      )}
                    </td>
                    <td>{getOrganizationName(role.organization_id)}</td>
                    <td>{role.excerpt || "—"}</td>
                    <td>{permCount}</td>
                    <td>
                      <div style={{ display: "flex", gap: "0.4rem" }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => openEditModal(role)}
                          disabled={deletingId === role.id}
                        >
                          {t("COMMON.EDIT")}
                        </button>
                        <button
                          type="button"
                          className="btn-danger"
                          onClick={() => handleDeleteRole(role, false)}
                          disabled={Boolean(role.system) || deletingId === role.id}
                        >
                          {deletingId === role.id ? t("COMMON.LOADING") : t("COMMON.DELETE")}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {meta.total_pages > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "0.75rem",
            marginTop: "1.25rem",
          }}
        >
          <button
            type="button"
            className="btn-secondary"
            disabled={meta.page <= 1 || loading}
            onClick={() => fetchRoles(meta.page - 1)}
          >
            Précédent
          </button>
          <span style={{ fontSize: "0.875rem", color: "#475569" }}>
            Page {meta.page} / {meta.total_pages}
          </span>
          <button
            type="button"
            className="btn-secondary"
            disabled={meta.page >= meta.total_pages || loading}
            onClick={() => fetchRoles(meta.page + 1)}
          >
            Suivant
          </button>
        </div>
      )}

      <RoleFormModal
        isOpen={modalOpen}
        role={editingRole}
        submitting={submitting}
        errorMessage={modalError}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
}