import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { organizationsApi } from "../api/organizations";
import { OrganizationFormModal } from "../components/organizations/OrganizationFormModal";
import { useI18n } from "../i18n";
import type {
  OrganizationCreatePayload,
  OrganizationItem,
  OrganizationUpdatePayload,
} from "../types/organization";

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

export function OrganizationsPage() {
  const { t } = useI18n();

  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<OrganizationItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchOrganizations = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setPageError(null);
      try {
        const res = await organizationsApi.list({
          page: targetPage,
          per_page: meta.per_page,
          search: search || undefined,
        });
        setOrganizations(res.items ?? []);
        setMeta(
          res.meta ?? {
            page: targetPage,
            per_page: meta.per_page,
            total: (res.items ?? []).length,
            total_pages: 1,
          }
        );
      } catch (err) {
        setPageError(extractErrorMessage(err, t("ORGANIZATION.LOAD_ERROR")));
      } finally {
        setLoading(false);
      }
    },
    [meta.per_page, search, t]
  );

  useEffect(() => {
    fetchOrganizations(1);
  }, [fetchOrganizations]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
  }

  function openCreateModal() {
    setEditingOrg(null);
    setModalError(null);
    setActionNotice(null);
    setModalOpen(true);
  }

  async function openEditModal(org: OrganizationItem) {
    setModalError(null);
    setActionNotice(null);
    setEditingOrg(org);
    setModalOpen(true);

    try {
      const fullOrg = await organizationsApi.getById(org.id);
      setEditingOrg(fullOrg);
    } catch {
      // Conserve l'objet courant si getById échoue
    }
  }

  function closeModal() {
    if (submitting) return;
    setModalOpen(false);
    setEditingOrg(null);
    setModalError(null);
  }

  async function handleModalSubmit(
    payload: OrganizationCreatePayload | OrganizationUpdatePayload,
    organizationId?: number
  ) {
    setSubmitting(true);
    setModalError(null);
    try {
      if (organizationId !== undefined) {
        await organizationsApi.update(organizationId, payload as OrganizationUpdatePayload);
        setActionNotice(`${t("ORGANIZATION.EDIT")} #${organizationId} — ${t("COMMON.UPDATE")}`);
      } else {
        await organizationsApi.create(payload as OrganizationCreatePayload);
        setActionNotice(`${t("ORGANIZATION.NEW")} — ${t("COMMON.CREATE")}`);
      }
      setModalOpen(false);
      setEditingOrg(null);
      await fetchOrganizations(meta.page);
    } catch (err) {
      setModalError(extractErrorMessage(err, t("ORGANIZATION.SAVE_ERROR")));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteOrganization(org: OrganizationItem) {
    if (!window.confirm(t("ORGANIZATION.DELETE_CONFIRM", { name: org.name }))) return;

    setDeletingId(org.id);
    setPageError(null);
    setActionNotice(null);

    try {
      await organizationsApi.remove(org.id);
      setActionNotice(t("ORGANIZATION.DELETE_SUCCESS", { name: org.name }));
      await fetchOrganizations(meta.page);
    } catch (err) {
      setPageError(extractErrorMessage(err, t("ORGANIZATION.DELETE_ERROR")));
    } finally {
      setDeletingId(null);
    }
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
            {t("ORGANIZATION.TITLE")}
          </h1>
          <p style={{ margin: "0.25rem 0 0", color: "#64748b", fontSize: "0.875rem" }}>
            {t("ORGANIZATION.MANAGE_ORGANIZATIONS", { total: meta.total })}
          </p>
        </div>

        <button type="button" className="btn-primary" onClick={openCreateModal}>
          + {t("ORGANIZATION.NEW")}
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
          placeholder={`${t("COMMON.SEARCH")} (${t("ORGANIZATION.NAME")}, ${t("ORGANIZATION.EMAIL")})...`}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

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
              <th>{t("ORGANIZATION.NAME")}</th>
              <th>{t("ORGANIZATION.EMAIL")}</th>
              <th>{t("ORGANIZATION.PHONE")}</th>
              <th>{t("ORGANIZATION.ADDRESS")}</th>
              <th>{t("COMMON.STATUS")}</th>
              <th>{t("COMMON.ACTIONS")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7}>{t("COMMON.LOADING")}</td>
              </tr>
            ) : organizations.length === 0 ? (
              <tr>
                <td colSpan={7}>{t("ORGANIZATION.NO_RESULTS")}</td>
              </tr>
            ) : (
              organizations.map((org) => {
                const locationText = [org.address, org.city, org.country]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <tr key={org.id}>
                    <td>
                      <strong>{org.name}</strong>
                    </td>
                    <td>{org.email || "—"}</td>
                    <td>{org.phone || "—"}</td>
                    <td>{locationText || "—"}</td>
                    <td>
                      <span
                        style={{
                          padding: "0.15rem 0.5rem",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          backgroundColor: org.active === false ? "#fee2e2" : "#dcfce7",
                          color: org.active === false ? "#991b1b" : "#166534",
                        }}
                      >
                        {org.active === false ? t("COMMON.INACTIVE") : t("COMMON.ACTIVE")}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "0.4rem" }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => openEditModal(org)}
                          disabled={deletingId === org.id}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="btn-danger"
                          onClick={() => handleDeleteOrganization(org)}
                          disabled={deletingId === org.id}
                        >
                          {deletingId === org.id ? t("COMMON.LOADING") : <Trash2 size={16} />}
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
            onClick={() => fetchOrganizations(meta.page - 1)}
          >
            {t("COMMON.PREVIOUS")}
          </button>
          <span style={{ fontSize: "0.875rem", color: "#475569" }}>
            Page {meta.page} / {meta.total_pages}
          </span>
          <button
            type="button"
            className="btn-secondary"
            disabled={meta.page >= meta.total_pages || loading}
            onClick={() => fetchOrganizations(meta.page + 1)}
          >
            {t("COMMON.NEXT")}
          </button>
        </div>
      )}

      <OrganizationFormModal
        isOpen={modalOpen}
        organization={editingOrg}
        submitting={submitting}
        errorMessage={modalError}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
}