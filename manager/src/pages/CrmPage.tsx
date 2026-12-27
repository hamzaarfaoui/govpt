import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { crmApi } from "../api/crm";
import { useAuth } from "../auth/AuthContext";
import { CrmActivityFormModal } from "../components/crm/CrmActivityFormModal";
import { PERMISSIONS } from "../config/rbac";
import { useI18n } from "../i18n";
import type {
  CrmActivity,
  CrmActivityCreatePayload,
  CrmActivityType,
  CrmActivityUpdatePayload,
  CrmOrganizationOption,
  CrmPipelineStage,
  CrmStageCounts,
  PaginationMeta,
} from "../types/crm";

const ACTIVITY_TYPES: CrmActivityType[] = ["CALL", "EMAIL", "FOLLOW_UP", "NOTE"];
const PIPELINE_STAGES: CrmPipelineStage[] = ["NEW", "IN_REVIEW", "VALIDATED", "MIGRATED"];

const EMPTY_COUNTS: CrmStageCounts = {
  NEW: 0,
  IN_REVIEW: 0,
  VALIDATED: 0,
  MIGRATED: 0,
};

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

export function CrmPage() {
  const { t } = useI18n();
  const { hasPermission, user } = useAuth();
  const userOrgId = user?.organization_id ?? null;
  const isOrgScoped = userOrgId !== null;
  const canCreate = hasPermission([PERMISSIONS.CREATE_CRM]);
  const canEdit = hasPermission([PERMISSIONS.EDIT_CRM]);
  const canDelete = hasPermission([PERMISSIONS.DELETE_CRM]);

  const [items, setItems] = useState<CrmActivity[]>([]);
  const [stageCounts, setStageCounts] = useState<CrmStageCounts>(EMPTY_COUNTS);
  const [organizations, setOrganizations] = useState<CrmOrganizationOption[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterStage, setFilterStage] = useState("");
  const [filterOrgId, setFilterOrgId] = useState("");

  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmActivity | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    crmApi
      .listOrganizations()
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

  const fetchActivities = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setPageError(null);
      try {
        const res = await crmApi.list({
          page: targetPage,
          per_page: meta.per_page,
          search: search || undefined,
          activity_type: filterType || undefined,
          pipeline_stage: filterStage || undefined,
          organization_id: isOrgScoped
            ? userOrgId
            : filterOrgId
            ? Number(filterOrgId)
            : undefined,
        });
        setItems(res.items ?? []);
        setStageCounts(res.stage_counts ?? EMPTY_COUNTS);
        setMeta(
          res.meta ?? {
            page: targetPage,
            per_page: meta.per_page,
            total: (res.items ?? []).length,
            total_pages: 1,
          }
        );
      } catch (err) {
        setPageError(extractErrorMessage(err, t("CRM.LOAD_ERROR")));
      } finally {
        setLoading(false);
      }
    },
    [meta.per_page, search, filterType, filterStage, isOrgScoped, userOrgId, filterOrgId, t]
  );

  useEffect(() => {
    fetchActivities(1);
  }, [fetchActivities]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
  }

  function handleOpenCreate() {
    setEditing(null);
    setModalError(null);
    setActionNotice(null);
    setModalOpen(true);
  }

  function handleOpenEdit(item: CrmActivity) {
    setEditing(item);
    setModalError(null);
    setActionNotice(null);
    setModalOpen(true);
  }

  function handleCloseModal() {
    if (submitting) return;
    setModalOpen(false);
    setEditing(null);
    setModalError(null);
  }

  async function handleSubmit(
    payload: CrmActivityCreatePayload | CrmActivityUpdatePayload,
    activityId?: number
  ) {
    setSubmitting(true);
    setModalError(null);
    try {
      if (activityId !== undefined) {
        await crmApi.update(activityId, payload as CrmActivityUpdatePayload);
        setActionNotice(t("CRM.UPDATED_NOTICE", { id: activityId }));
      } else {
        await crmApi.create(payload as CrmActivityCreatePayload);
        setActionNotice(t("CRM.CREATED_NOTICE"));
      }
      setModalOpen(false);
      setEditing(null);
      await fetchActivities(meta.page);
    } catch (err) {
      setModalError(extractErrorMessage(err, t("CRM.SAVE_ERROR")));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm(t("CRM.DELETE_CONFIRM"))) return;

    setDeletingId(id);
    setPageError(null);
    setActionNotice(null);

    try {
      await crmApi.remove(id, true);
      setActionNotice(t("CRM.DELETE_SUCCESS", { id }));
      await fetchActivities(meta.page);
    } catch (err) {
      setPageError(extractErrorMessage(err, t("CRM.DELETE_ERROR")));
    } finally {
      setDeletingId(null);
    }
  }

  function getOrganizationName(orgId: number): string {
    const found = organizations.find((o) => o.id === orgId);
    return found ? found.name : t("CRM.ORGANIZATION_FALLBACK", { id: orgId });
  }

  const colSpan = isOrgScoped ? 5 : 6;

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
            {t("CRM.TITLE")}
          </h1>
          <p style={{ margin: "0.25rem 0 0", color: "#64748b", fontSize: "0.875rem" }}>
            {t("CRM.SUBTITLE", { total: meta.total })}
          </p>
        </div>

        {canCreate && (
          <button type="button" className="btn-primary" onClick={handleOpenCreate}>
            + {t("CRM.NEW")}
          </button>
        )}
      </div>

      {/* Compteurs pipeline */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: "0.75rem",
          marginBottom: "1.25rem",
        }}
      >
        {PIPELINE_STAGES.map((stage) => {
          const active = filterStage === stage;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setFilterStage(active ? "" : stage)}
              style={{
                padding: "0.75rem 1rem",
                textAlign: "left",
                border: active ? "1.5px solid #2563eb" : "1px solid #e2e8f0",
                borderRadius: "0.5rem",
                backgroundColor: active ? "#eff6ff" : "#ffffff",
                cursor: "pointer",
              }}
            >
              <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                {t(`CRM.STAGES.${stage}`)}
              </div>
              <div style={{ fontSize: "1.35rem", fontWeight: 700, color: "#0f172a" }}>
                {stageCounts[stage]}
              </div>
            </button>
          );
        })}
      </div>

      {/* Barre de filtres */}
      <form
        onSubmit={handleSearchSubmit}
        className="filters-bar"
        style={{
          display: "flex",
          gap: "0.75rem",
          marginBottom: "1.25rem",
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <input
          type="text"
          className="form-input"
          style={{ flex: 1, minWidth: "200px" }}
          placeholder={t("CRM.SEARCH_PLACEHOLDER")}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        {!isOrgScoped && (
          <select
            className="form-input"
            style={{ width: "210px" }}
            value={filterOrgId}
            onChange={(e) => setFilterOrgId(e.target.value)}
          >
            <option value="">{t("CRM.ALL_ORGANIZATIONS")}</option>
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        )}

        <select
          className="form-input"
          style={{ width: "170px" }}
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="">{t("CRM.ALL_TYPES")}</option>
          {ACTIVITY_TYPES.map((typeKey) => (
            <option key={typeKey} value={typeKey}>
              {t(`CRM.TYPES.${typeKey}`)}
            </option>
          ))}
        </select>

        <select
          className="form-input"
          style={{ width: "170px" }}
          value={filterStage}
          onChange={(e) => setFilterStage(e.target.value)}
        >
          <option value="">{t("CRM.ALL_STAGES")}</option>
          {PIPELINE_STAGES.map((stageKey) => (
            <option key={stageKey} value={stageKey}>
              {t(`CRM.STAGES.${stageKey}`)}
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

      {/* Tableau */}
      <div className="table-responsive" style={{ overflowX: "auto" }}>
        <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>{t("CRM.ACTIVITY_TYPE")}</th>
              <th>{t("CRM.PIPELINE_STAGE")}</th>
              <th>{t("CRM.SUMMARY")}</th>
              {!isOrgScoped && <th>{t("CRM.ORGANIZATION")}</th>}
              <th>{t("CRM.NEXT_ACTION_AT")}</th>
              <th>{t("CRM.ACTIONS")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={colSpan}>{t("COMMON.LOADING")}</td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={colSpan}>{t("CRM.EMPTY")}</td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id}>
                  <td>{t(`CRM.TYPES.${item.activity_type}`)}</td>
                  <td>{t(`CRM.STAGES.${item.pipeline_stage}`)}</td>
                  <td>{item.summary}</td>
                  {!isOrgScoped && (
                    <td>
                      <strong>{getOrganizationName(item.organization_id)}</strong>
                      {(item.property_id || item.contact_id) && (
                        <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                          {item.property_id ? t("CRM.PROPERTY_SHORT", { id: item.property_id }) : ""}
                          {item.property_id && item.contact_id ? " • " : ""}
                          {item.contact_id ? t("CRM.CONTACT_SHORT", { id: item.contact_id }) : ""}
                        </div>
                      )}
                    </td>
                  )}
                  <td>
                    {item.next_action_at
                      ? item.next_action_at.slice(0, 16).replace("T", " ")
                      : "—"}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      {canEdit && (
                        <button
                          type="button"
                          className="btn-secondary btn-icon"
                          onClick={() => handleOpenEdit(item)}
                          disabled={deletingId === item.id}
                          title={t("COMMON.EDIT")}
                          aria-label={t("COMMON.EDIT")}
                        >
                          <Pencil size={16} />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="btn-danger btn-icon"
                          onClick={() => void handleDelete(item.id)}
                          disabled={deletingId === item.id}
                          title={t("COMMON.DELETE")}
                          aria-label={t("COMMON.DELETE")}
                        >
                          {deletingId === item.id ? t("COMMON.LOADING") : <Trash2 size={16} />}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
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
            onClick={() => fetchActivities(meta.page - 1)}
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
            onClick={() => fetchActivities(meta.page + 1)}
          >
            {t("COMMON.NEXT")}
          </button>
        </div>
      )}

      <CrmActivityFormModal
        isOpen={modalOpen}
        activity={editing}
        submitting={submitting}
        errorMessage={modalError}
        onClose={handleCloseModal}
        onSubmit={handleSubmit}
      />
    </div>
  );
}