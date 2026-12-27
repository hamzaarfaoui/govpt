import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { crmApi } from "../../api/crm";
import { useAuth } from "../../auth/AuthContext";
import { PERMISSIONS } from "../../config/rbac";
import { useI18n } from "../../i18n";
import type {
  CrmActivity,
  CrmActivityType,
  CrmPipelineStage,
} from "../../types/crm";

const ACTIVITY_TYPES: CrmActivityType[] = ["CALL", "EMAIL", "FOLLOW_UP", "NOTE"];
const PIPELINE_STAGES: CrmPipelineStage[] = ["NEW", "IN_REVIEW", "VALIDATED", "MIGRATED"];
const PAGE_LIMIT = 10;

interface ContactMeta {
  first_name?: string | null;
  last_name?: string | null;
  company_name?: string | null;
}

interface PropertyMeta {
  property_number?: string | number | null;
  adress?: string | null;
  city?: string | null;
  zipcode?: string | null;
}

interface EntityCrmActivitiesTabProps {
  isActive: boolean;
  organizationId: number;
  propertyId?: number;
  contactId?: number;
  /** Optionnel : métadonnées déjà connues côté parent pour le filtrage texte local */
  contactsById?: Record<number, ContactMeta>;
  propertiesById?: Record<number, PropertyMeta>;
  searchPlaceholder: string;
  refreshToken?: number;
  onCreateActivity: (ctx: {
    organization_id: number;
    property_id?: number | null;
    contact_id?: number | null;
  }) => void;
}

export function EntityCrmActivitiesTab({
  isActive,
  organizationId,
  propertyId,
  contactId,
  contactsById = {},
  propertiesById = {},
  searchPlaceholder,
  refreshToken = 0,
  onCreateActivity,
}: EntityCrmActivitiesTabProps) {
  const { t } = useI18n();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission([PERMISSIONS.CREATE_CRM]);

  const [activityType, setActivityType] = useState("");
  const [pipelineStage, setPipelineStage] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<CrmActivity[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cache en mémoire par clé (scope + filtres + page + refreshToken) : pas de rechargement au switch d'onglet
  const cacheRef = useRef<
    Map<string, { items: CrmActivity[]; totalPages: number }>
  >(new Map());
  const lastRefreshRef = useRef(refreshToken);

  if (lastRefreshRef.current !== refreshToken) {
    lastRefreshRef.current = refreshToken;
    cacheRef.current.clear();
  }

  const cacheKey = useMemo(
    () =>
      JSON.stringify({
        org: organizationId,
        prop: propertyId ?? null,
        contact: contactId ?? null,
        type: activityType,
        stage: pipelineStage,
        page,
      }),
    [organizationId, propertyId, contactId, activityType, pipelineStage, page]
  );

  const loadActivities = useCallback(async () => {
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setItems(cached.items);
      setTotalPages(cached.totalPages);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await crmApi.list({
        organization_id: organizationId,
        property_id: propertyId,
        contact_id: contactId,
        activity_type: activityType || undefined,
        pipeline_stage: pipelineStage || undefined,
        page,
        per_page: PAGE_LIMIT,
      });
      const nextItems = res.items ?? [];
      const nextTotalPages = Math.max(1, res.meta?.total_pages ?? 1);
      cacheRef.current.set(cacheKey, { items: nextItems, totalPages: nextTotalPages });
      setItems(nextItems);
      setTotalPages(nextTotalPages);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors du chargement des activités CRM."
      );
    } finally {
      setLoading(false);
    }
  }, [cacheKey, organizationId, propertyId, contactId, activityType, pipelineStage, page]);

  useEffect(() => {
    if (!isActive) return;
    void loadActivities();
  }, [isActive, loadActivities]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;

    return items.filter((act) => {
      const contact = act.contact_id ? contactsById[act.contact_id] : undefined;
      const prop = act.property_id ? propertiesById[act.property_id] : undefined;

      const haystack = [
        act.summary,
        contact?.first_name,
        contact?.last_name,
        contact?.company_name,
        prop?.property_number !== undefined && prop?.property_number !== null
          ? String(prop.property_number)
          : null,
        prop?.adress,
        prop?.city,
        prop?.zipcode,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [items, search, contactsById, propertiesById]);

  if (!isActive) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.5rem",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", flex: 1 }}>
          <select
            className="form-input"
            style={{ width: "175px" }}
            value={activityType}
            onChange={(e) => {
              setActivityType(e.target.value);
              setPage(1);
            }}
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
            style={{ width: "175px" }}
            value={pipelineStage}
            onChange={(e) => {
              setPipelineStage(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t("CRM.ALL_STAGES")}</option>
            {PIPELINE_STAGES.map((stageKey) => (
              <option key={stageKey} value={stageKey}>
                {t(`CRM.STAGES.${stageKey}`)}
              </option>
            ))}
          </select>

          <input
            type="text"
            className="form-input"
            style={{ flex: 1, minWidth: "220px" }}
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {canCreate && (
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              onCreateActivity({
                organization_id: organizationId,
                property_id: propertyId ?? null,
                contact_id: contactId ?? null,
              })
            }
          >
            + {t("CRM.NEW")}
          </button>
        )}
      </div>

      {error && <div className="login-error">{error}</div>}

      <div className="table-responsive" style={{ overflowX: "auto" }}>
        <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>ID</th>
              <th>{t("CRM.ACTIVITY_TYPE")}</th>
              <th>{t("CRM.PIPELINE_STAGE")}</th>
              <th>{t("CRM.SUMMARY")}</th>
              <th>{t("CRM.NEXT_ACTION_AT")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5}>{t("COMMON.LOADING")}</td>
              </tr>
            ) : filteredItems.length === 0 ? (
              <tr>
                <td colSpan={5}>{t("CRM.EMPTY")}</td>
              </tr>
            ) : (
              filteredItems.map((act) => {
                const c = act.contact_id ? contactsById[act.contact_id] : undefined;
                const p = act.property_id ? propertiesById[act.property_id] : undefined;
                return (
                  <tr key={act.id}>
                    <td>#{act.id}</td>
                    <td>{t(`CRM.TYPES.${act.activity_type}`)}</td>
                    <td>{t(`CRM.STAGES.${act.pipeline_stage}`)}</td>
                    <td>
                      <div>{act.summary}</div>
                      {(c || p) && (
                        <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                          {c
                            ? [c.company_name, c.first_name, c.last_name]
                                .filter(Boolean)
                                .join(" ")
                            : ""}
                          {c && p ? " • " : ""}
                          {p
                            ? [
                                p.property_number ? `#${p.property_number}` : null,
                                p.adress,
                                p.city,
                              ]
                                .filter(Boolean)
                                .join(" ")
                            : ""}
                        </div>
                      )}
                    </td>
                    <td>
                      {act.next_action_at
                        ? act.next_action_at.slice(0, 16).replace("T", " ")
                        : "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "0.5rem",
            alignItems: "center",
          }}
        >
          <button
            type="button"
            className="btn-secondary"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => p - 1)}
          >
            {t("COMMON.PREVIOUS")}
          </button>
          <span style={{ fontSize: "0.85rem", color: "#475569" }}>
            {t("COMMON.PAGE_OF", { page, total: totalPages })}
          </span>
          <button
            type="button"
            className="btn-secondary"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            {t("COMMON.NEXT")}
          </button>
        </div>
      )}
    </div>
  );
}