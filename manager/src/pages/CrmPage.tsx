import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Columns3,
  FileText,
  Mail,
  Pencil,
  Phone,
  Table2,
  Trash2,
} from "lucide-react";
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
const TABLE_PER_PAGE = 20;

const EMPTY_COUNTS: CrmStageCounts = {
  NEW: 0,
  IN_REVIEW: 0,
  VALIDATED: 0,
  MIGRATED: 0,
};

type DueStatus = "overdue" | "today" | "upcoming" | "none";

function truncateSummary(text: string, maxLength = 20): string {
  if (!text) return "";
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

function getDueStatus(value?: string | null): DueStatus {
  if (!value) return "none";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "none";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (date < startOfToday) return "overdue";
  if (date <= endOfToday) return "today";
  return "upcoming";
}

function getCreatorLabel(
  item: CrmActivity,
  currentUserId: string | number | null | undefined,
  meLabel: string
): { label: string; initials: string } {
  if (
    currentUserId !== null &&
    currentUserId !== undefined &&
    String(currentUserId).trim() !== "" &&
    item.created_by !== null &&
    item.created_by !== undefined &&
    String(item.created_by) === String(currentUserId)
  ) {
    return { label: meLabel, initials: "ME" };
  }

  const fullName =
    [item.created_by_user?.firstname, item.created_by_user?.lastname]
      .filter((v): v is string => Boolean(v && v.trim()))
      .join(" ")
      .trim() ||
    item.created_by_name ||
    item.creator_name ||
    item.created_by_user?.email ||
    (item.created_by ? `#${item.created_by}` : "—");

  const initials =
    fullName
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "—";

  return { label: fullName, initials };
}

function renderTypeIcon(type: string) {
  switch (type) {
    case "CALL":
      return <Phone size={13} />;
    case "EMAIL":
      return <Mail size={13} />;
    case "FOLLOW_UP":
      return <CalendarClock size={13} />;
    case "NOTE":
    default:
      return <FileText size={13} />;
  }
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

export function CrmPage() {
  const { t } = useI18n();
  const { hasPermission, user } = useAuth();
  const userOrgId = user?.organization_id ?? null;
  const isOrgScoped = userOrgId !== null;
  const canCreate = hasPermission([PERMISSIONS.CREATE_CRM]);
  const canEdit = hasPermission([PERMISSIONS.EDIT_CRM]);
  const canDelete = hasPermission([PERMISSIONS.DELETE_CRM]);

  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [items, setItems] = useState<CrmActivity[]>([]);
  const [stageCounts, setStageCounts] = useState<CrmStageCounts>(EMPTY_COUNTS);
  const [organizations, setOrganizations] = useState<CrmOrganizationOption[]>([]);

  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    per_page: TABLE_PER_PAGE,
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
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dragOverStage, setDragOverStage] = useState<CrmPipelineStage | null>(null);

  useEffect(() => {
    if (isOrgScoped) {
      setOrganizations([]);
      return;
    }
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
  }, [isOrgScoped]);

  const fetchActivities = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setPageError(null);
      try {
        const effectivePerPage = viewMode === "kanban" ? 100 : TABLE_PER_PAGE;
        const res = await crmApi.list({
          page: targetPage,
          per_page: effectivePerPage,
          search: search || undefined,
          activity_type: filterType || undefined,
          pipeline_stage: filterStage || undefined,
          organization_id: isOrgScoped
            ? userOrgId
            : filterOrgId
            ? Number(filterOrgId)
            : undefined,
        });
        const list = res.items ?? [];
        setItems(list);
        setStageCounts(res.stage_counts ?? EMPTY_COUNTS);
        setMeta(
          res.meta ?? {
            page: targetPage,
            per_page: effectivePerPage,
            total: list.length,
            total_pages: 1,
          }
        );
      } catch (err) {
        setPageError(extractErrorMessage(err, t("CRM.LOAD_ERROR")));
      } finally {
        setLoading(false);
      }
    },
    [viewMode, search, filterType, filterStage, isOrgScoped, userOrgId, filterOrgId, t]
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

  async function handleQuickStageChange(item: CrmActivity, nextStage: CrmPipelineStage) {
    if (!canEdit || item.pipeline_stage === nextStage) return;
    setPageError(null);
    try {
      await crmApi.update(item.id, { pipeline_stage: nextStage });
      setActionNotice(
        `${t("CRM.UPDATED_NOTICE", { id: item.id })} → ${t(`CRM.STAGES.${nextStage}`)}`
      );
      await fetchActivities(meta.page);
    } catch (err) {
      setPageError(extractErrorMessage(err, t("CRM.SAVE_ERROR")));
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

  function getOrganizationName(item: CrmActivity): string {
    if (item.organization_name) return item.organization_name;
    const found = organizations.find((o) => o.id === item.organization_id);
    return found ? found.name : t("CRM.ORGANIZATION_FALLBACK", { id: item.organization_id });
  }

  function formatPropertyDisplay(item: CrmActivity): { text: string; searchKey: string } | null {
    if (!item.property_id) return null;
    return {
      text: item.property_label || t("CRM.PROPERTY_SHORT", { id: item.property_id }),
      searchKey: String(item.property_id),
    };
  }

  function formatContactDisplay(item: CrmActivity): { text: string; searchKey: string } | null {
    if (!item.contact_id) return null;
    const label = item.contact_label || t("CRM.CONTACT_SHORT", { id: item.contact_id });
    return {
      text: label,
      searchKey: label,
    };
  }

  function renderDueBadge(value?: string | null) {
    const status = getDueStatus(value);
    if (!value) return <span className="cell-sub">—</span>;

    const formatted = value.slice(0, 16).replace("T", " ");
    const badgeLabel =
      status === "overdue" ? t("CRM.OVERDUE") : status === "today" ? t("CRM.TODAY") : t("CRM.UPCOMING");

    return (
      <div className="crm-due-cell">
        <span>{formatted}</span>
        <span className={`crm-due-badge crm-due-badge--${status}`}>{badgeLabel}</span>
      </div>
    );
  }

  const groupedByStage = useMemo(() => {
    const map: Record<CrmPipelineStage, CrmActivity[]> = {
      NEW: [],
      IN_REVIEW: [],
      VALIDATED: [],
      MIGRATED: [],
    };
    for (const item of items) {
      const stage = (PIPELINE_STAGES.includes(item.pipeline_stage as CrmPipelineStage)
        ? item.pipeline_stage
        : "NEW") as CrmPipelineStage;
      map[stage].push(item);
    }
    return map;
  }, [items]);

  const colSpan = isOrgScoped ? 7 : 8;

  return (
    <div className="panel-card">
      <div className="page-header">
        <div>
          <h1 className="panel-title">{t("CRM.TITLE")}</h1>
          <p className="panel-text">{t("CRM.SUBTITLE", { total: meta.total })}</p>
        </div>

        <div className="crm-header-actions">
          <div className="crm-view-switch" role="group" aria-label="Mode d'affichage">
            <button
              type="button"
              className={`crm-view-btn ${viewMode === "table" ? "crm-view-btn--active" : ""}`}
              onClick={() => setViewMode("table")}
            >
              <Table2 size={15} />
              {t("CRM.LIST")}
            </button>
            <button
              type="button"
              className={`crm-view-btn ${viewMode === "kanban" ? "crm-view-btn--active" : ""}`}
              onClick={() => setViewMode("kanban")}
            >
              <Columns3 size={15} />
              {t("CRM.KANBAN")}
            </button>
          </div>

          {canCreate && (
            <button type="button" className="btn-primary" onClick={handleOpenCreate}>
              + {t("CRM.NEW")}
            </button>
          )}
        </div>
      </div>

      {/* Compteurs pipeline */}
      <div className="crm-kpis">
        {PIPELINE_STAGES.map((stage) => {
          const active = filterStage === stage;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setFilterStage(active ? "" : stage)}
              className={`crm-kpi-card crm-kpi-card--${stage.toLowerCase()} ${
                active ? "crm-kpi-card--active" : ""
              }`}
            >
              <div className="crm-kpi-label">{t(`CRM.STAGES.${stage}`)}</div>
              <div className="crm-kpi-value">{stageCounts[stage]}</div>
            </button>
          );
        })}
      </div>

      {/* Barre de filtres */}
      <form onSubmit={handleSearchSubmit} className="toolbar-row">
        <input
          type="text"
          className="form-input toolbar-search"
          placeholder={t("CRM.SEARCH_PLACEHOLDER")}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        {!isOrgScoped && (
          <select
            className="form-input toolbar-select"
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
          className="form-input toolbar-select"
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
          className="form-input toolbar-select"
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
        <div className="crm-notice">
          <CheckCircle2 size={16} />
          <span>{actionNotice}</span>
        </div>
      )}
      {pageError && <div className="login-error">{pageError}</div>}

      {viewMode === "table" ? (
        <>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("CRM.ACTIVITY_TYPE")}</th>
                  <th>{t("CRM.PIPELINE_STAGE")}</th>
                  <th>{t("CRM.SUMMARY")}</th>
                  <th>Dossier / Contact</th>
                  {!isOrgScoped && <th>{t("CRM.ORGANIZATION")}</th>}
                  <th>Auteur</th>
                  <th>{t("CRM.NEXT_ACTION_AT")}</th>
                  <th>{t("CRM.ACTIONS")}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={colSpan} className="table-empty">
                      {t("COMMON.LOADING")}
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={colSpan} className="table-empty">
                      {t("CRM.EMPTY")}
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const creator = getCreatorLabel(item, user?.id, t("CRM.ME"));
                    const propDisplay = formatPropertyDisplay(item);
                    const contactDisplay = formatContactDisplay(item);

                    return (
                      <tr key={item.id}>
                        <td>
                          <span
                            className={`crm-type-badge crm-type-badge--${item.activity_type.toLowerCase()}`}
                          >
                            {renderTypeIcon(item.activity_type)}
                            {t(`CRM.TYPES.${item.activity_type}`)}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`crm-stage-badge crm-stage-badge--${item.pipeline_stage.toLowerCase()}`}
                          >
                            {t(`CRM.STAGES.${item.pipeline_stage}`)}
                          </span>
                        </td>
                        <td>
                          <div className="cell-main" title={item.summary}>
                            {truncateSummary(item.summary)}
                          </div>
                        </td>
                        <td>
                          <div className="crm-links-stack">
                            {propDisplay && (
                              <a
                                href={`/properties?search=${encodeURIComponent(propDisplay.searchKey)}`}
                                className="crm-entity-link"
                              >
                                {propDisplay.text}
                              </a>
                            )}
                            {contactDisplay && (
                              <a
                                href={`/contacts?search=${encodeURIComponent(contactDisplay.searchKey)}`}
                                className="crm-entity-link crm-entity-link--muted"
                              >
                                {contactDisplay.text}
                              </a>
                            )}
                            {!propDisplay && !contactDisplay && <span className="cell-sub">—</span>}
                          </div>
                        </td>
                        {!isOrgScoped && (
                          <td>
                            <div className="cell-main">{getOrganizationName(item)}</div>
                          </td>
                        )}
                        <td>
                          <div className="crm-author-chip" title={creator.label}>
                            <span className="crm-author-avatar">{creator.initials}</span>
                            <span className="crm-author-name">{creator.label}</span>
                          </div>
                        </td>
                        <td>{renderDueBadge(item.next_action_at)}</td>
                        <td>
                          <div className="actions-cell">
                            {canEdit && (
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => handleOpenEdit(item)}
                                disabled={deletingId === item.id}
                                title={t("COMMON.EDIT")}
                                aria-label={t("COMMON.EDIT")}
                              >
                                <Pencil size={15} />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                className="btn-danger btn-sm"
                                onClick={() => void handleDelete(item.id)}
                                disabled={deletingId === item.id}
                                title={t("COMMON.DELETE")}
                                aria-label={t("COMMON.DELETE")}
                              >
                                {deletingId === item.id ? (
                                  t("COMMON.LOADING")
                                ) : (
                                  <Trash2 size={15} />
                                )}
                              </button>
                            )}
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
            <div className="pagination-bar">
              <span className="panel-text">
                Page {meta.page} / {meta.total_pages}
              </span>
              <div className="pagination-buttons">
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={meta.page <= 1 || loading}
                  onClick={() => fetchActivities(meta.page - 1)}
                >
                  {t("COMMON.PREVIOUS")}
                </button>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={meta.page >= meta.total_pages || loading}
                  onClick={() => fetchActivities(meta.page + 1)}
                >
                  {t("COMMON.NEXT")}
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="crm-kanban-grid">
          {PIPELINE_STAGES.map((stage) => {
            const stageItems = groupedByStage[stage];
            const isDropTarget = dragOverStage === stage;

            return (
              <section
                key={stage}
                className={`crm-kanban-col ${isDropTarget ? "crm-kanban-col--over" : ""}`}
                onDragOver={(e) => {
                  if (!canEdit) return;
                  e.preventDefault();
                  setDragOverStage(stage);
                }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStage(null);
                  const id = draggedId ?? Number(e.dataTransfer.getData("text/plain"));
                  const target = items.find((i) => i.id === id);
                  setDraggedId(null);
                  if (target) {
                    void handleQuickStageChange(target, stage);
                  }
                }}
              >
                <div className="crm-kanban-col-header">
                  <span className={`crm-stage-badge crm-stage-badge--${stage.toLowerCase()}`}>
                    {t(`CRM.STAGES.${stage}`)}
                  </span>
                  <span className="crm-kanban-count">{stageItems.length}</span>
                </div>

                <div className="crm-kanban-cards">
                  {stageItems.length === 0 ? (
                    <div className="crm-kanban-empty">{t("CRM.EMPTY")}</div>
                  ) : (
                    stageItems.map((item) => {
                      const creator = getCreatorLabel(item, user?.id, t("CRM.ME"));
                      const propDisplay = formatPropertyDisplay(item);
                      const contactDisplay = formatContactDisplay(item);

                      return (
                        <article
                          key={item.id}
                          className="crm-kanban-card"
                          draggable={canEdit}
                          onDragStart={(e) => {
                            setDraggedId(item.id);
                            e.dataTransfer.setData("text/plain", String(item.id));
                          }}
                          onDragEnd={() => {
                            setDraggedId(null);
                            setDragOverStage(null);
                          }}
                        >
                          <div className="crm-kanban-card-top">
                            <span
                              className={`crm-type-badge crm-type-badge--${item.activity_type.toLowerCase()}`}
                            >
                              {renderTypeIcon(item.activity_type)}
                              {t(`CRM.TYPES.${item.activity_type}`)}
                            </span>
                            {!isOrgScoped && (
                              <span className="crm-kanban-org">
                                {getOrganizationName(item)}
                              </span>
                            )}
                          </div>

                          <p className="crm-kanban-summary" title={item.summary}>
                            {truncateSummary(item.summary)}
                          </p>

                          {(propDisplay || contactDisplay) && (
                            <div className="crm-links-stack">
                              {propDisplay && (
                                <span className="crm-entity-link">{propDisplay.text}</span>
                              )}
                              {contactDisplay && (
                                <span className="crm-entity-link crm-entity-link--muted">
                                  {contactDisplay.text}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="crm-kanban-card-meta">
                            <span className="crm-author-chip" title={creator.label}>
                              <span className="crm-author-avatar">{creator.initials}</span>
                              <span>{creator.label}</span>
                            </span>
                            {renderDueBadge(item.next_action_at)}
                          </div>

                          <div className="crm-kanban-card-footer">
                            {canEdit && (
                              <select
                                className="form-input crm-stage-select"
                                value={item.pipeline_stage}
                                onChange={(e) =>
                                  void handleQuickStageChange(
                                    item,
                                    e.target.value as CrmPipelineStage
                                  )
                                }
                              >
                                {PIPELINE_STAGES.map((s) => (
                                  <option key={s} value={s}>
                                    {t(`CRM.STAGES.${s}`)}
                                  </option>
                                ))}
                              </select>
                            )}

                            <div className="actions-cell">
                              {canEdit && (
                                <button
                                  type="button"
                                  className="btn-secondary btn-sm"
                                  onClick={() => handleOpenEdit(item)}
                                  title={t("COMMON.EDIT")}
                                >
                                  <Pencil size={14} />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  className="btn-danger btn-sm"
                                  onClick={() => void handleDelete(item.id)}
                                  title={t("COMMON.DELETE")}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <CrmActivityFormModal
        isOpen={modalOpen}
        activity={editing}
        lockedOrganizationId={isOrgScoped ? userOrgId : null}
        submitting={submitting}
        errorMessage={modalError}
        onClose={handleCloseModal}
        onSubmit={handleSubmit}
      />
    </div>
  );
}