import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { locationsApi } from "../api/locations";
import { organizationsApi } from "../api/organizations";
import { useAuth } from "../auth/AuthContext";
import { LocationFormModal } from "../components/locations/LocationFormModal";
import { useI18n } from "../i18n";
import type {
  LocationCreatePayload,
  LocationItem,
  LocationUpdatePayload,
  PaginationMeta,
} from "../types/location";
import type { OrganizationItem } from "../types/organization";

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

export function LocationsPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const userOrgId = user?.organization_id ?? null;
  const isOrgScoped = userOrgId !== null;

  const [locations, setLocations] = useState<LocationItem[]>([]);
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
  const [editingLocation, setEditingLocation] = useState<LocationItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    if (isOrgScoped) {
      setOrganizations([]);
      return;
    }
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
  }, [isOrgScoped]);

  const fetchLocations = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setPageError(null);
      try {
        const res = await locationsApi.list({
          page: targetPage,
          per_page: meta.per_page,
          search: search || undefined,
          organization_id: isOrgScoped
            ? userOrgId
            : selectedOrgId === ""
            ? undefined
            : Number(selectedOrgId),
        });
        setLocations(res.items ?? []);
        setMeta(
          res.meta ?? {
            page: targetPage,
            per_page: meta.per_page,
            total: (res.items ?? []).length,
            total_pages: 1,
          }
        );
      } catch (err) {
        setPageError(extractErrorMessage(err, t("LOCATION.LOAD_ERROR")));
      } finally {
        setLoading(false);
      }
    },
    [meta.per_page, search, isOrgScoped, userOrgId, selectedOrgId, t]
  );

  useEffect(() => {
    fetchLocations(1);
  }, [fetchLocations]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
  }

  function openCreateModal() {
    setEditingLocation(null);
    setModalError(null);
    setActionNotice(null);
    setModalOpen(true);
  }

  async function openEditModal(loc: LocationItem) {
    setModalError(null);
    setActionNotice(null);
    setEditingLocation(loc);
    setModalOpen(true);

    try {
      const fullLoc = await locationsApi.getById(loc.id);
      setEditingLocation(fullLoc);
    } catch {
      // Conserve l'objet courant si getById échoue
    }
  }

  function closeModal() {
    if (submitting) return;
    setModalOpen(false);
    setEditingLocation(null);
    setModalError(null);
  }

  async function handleModalSubmit(
    payload: LocationCreatePayload | LocationUpdatePayload,
    locationId?: number
  ) {
    setSubmitting(true);
    setModalError(null);
    try {
      if (locationId !== undefined) {
        await locationsApi.update(locationId, payload as LocationUpdatePayload);
        setActionNotice(`${t("LOCATION.EDIT")} #${locationId} — ${t("COMMON.UPDATE")}`);
      } else {
        await locationsApi.create(payload as LocationCreatePayload);
        setActionNotice(`${t("LOCATION.NEW")} — ${t("COMMON.CREATE")}`);
      }
      setModalOpen(false);
      setEditingLocation(null);
      await fetchLocations(meta.page);
    } catch (err) {
      setModalError(extractErrorMessage(err, t("LOCATION.SAVE_ERROR")));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteLocation(loc: LocationItem) {
    if (!window.confirm(t("LOCATION.DELETE_CONFIRM", { name: loc.name }))) return;

    setDeletingId(loc.id);
    setPageError(null);
    setActionNotice(null);

    try {
      await locationsApi.remove(loc.id);
      setActionNotice(t("LOCATION.DELETE_SUCCESS", { name: loc.name }));
      await fetchLocations(meta.page);
    } catch (err) {
      setPageError(extractErrorMessage(err, t("LOCATION.DELETE_ERROR")));
    } finally {
      setDeletingId(null);
    }
  }

  function getOrganizationName(orgId: number): string {
    const found = organizations.find((o) => o.id === orgId);
    return found ? found.name : t("LOCATION.ORGANIZATION_FALLBACK", { id: orgId });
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
            {t("LOCATION.TITLE")}
          </h1>
          <p style={{ margin: "0.25rem 0 0", color: "#64748b", fontSize: "0.875rem" }}>
            {t("LOCATION.MANAGE_LOCATIONS", { total: meta.total })}
          </p>
        </div>

        <button type="button" className="btn-primary" onClick={openCreateModal}>
          + {t("LOCATION.NEW")}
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
          placeholder={`${t("COMMON.SEARCH")} (${t("LOCATION.NAME")}, ${t("LOCATION.SEARCH_PLACEHOLDER")})...`}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        {!isOrgScoped && (
          <select
            className="form-input"
            style={{ width: "240px" }}
            value={selectedOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value ? Number(e.target.value) : "")}
          >
            <option value="">{t("LOCATION.ALL_ORGANIZATIONS")}</option>
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        )}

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
              <th>{t("LOCATION.NAME")}</th>
              <th>{t("LOCATION.CODE")}</th>
              {!isOrgScoped && <th>{t("LOCATION.ORGANIZATION")}</th>}
              <th>{t("LOCATION.TYPE")}</th>
              <th>{t("LOCATION.EXTRACT")}</th>
              <th>{t("COMMON.ACTIONS")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={colSpan}>{t("COMMON.LOADING")}</td>
              </tr>
            ) : locations.length === 0 ? (
              <tr>
                <td colSpan={colSpan}>{t("LOCATION.NO_RESULTS")}</td>
              </tr>
            ) : (
              locations.map((loc) => (
                <tr key={loc.id}>
                  <td>
                    <strong>{loc.name}</strong>
                  </td>
                  <td>{loc.location_code || "—"}</td>
                  {!isOrgScoped && <td>{getOrganizationName(loc.organization_id)}</td>}
                  <td>
                    <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                      {loc.is_municipal && (
                        <span
                          style={{
                            padding: "0.15rem 0.5rem",
                            borderRadius: "999px",
                            fontSize: "0.75rem",
                            backgroundColor: "#e0f2fe",
                            color: "#075985",
                          }}
                        >
                          {t("LOCATION.MUNICIPALITY")}
                        </span>
                      )}
                      {loc.unorganized_territory && (
                        <span
                          style={{
                            padding: "0.15rem 0.5rem",
                            borderRadius: "999px",
                            fontSize: "0.75rem",
                            backgroundColor: "#fef3c7",
                            color: "#92400e",
                          }}
                        >
                          {t("LOCATION.UNORGANIZED_TERRITORY")}
                        </span>
                      )}
                      {!loc.is_municipal && !loc.unorganized_territory && "—"}
                    </div>
                  </td>
                  <td>{loc.excerpt || "—"}</td>
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        type="button"
                        className="btn-secondary btn-icon"
                        onClick={() => openEditModal(loc)}
                        disabled={deletingId === loc.id}
                        title={t("COMMON.EDIT")}
                        aria-label={t("COMMON.EDIT")}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-icon"
                        onClick={() => handleDeleteLocation(loc)}
                        disabled={deletingId === loc.id}
                        title={t("COMMON.DELETE")}
                        aria-label={t("COMMON.DELETE")}
                      >
                        {deletingId === loc.id ? t("COMMON.LOADING") : <Trash2 size={16} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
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
            onClick={() => fetchLocations(meta.page - 1)}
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
            onClick={() => fetchLocations(meta.page + 1)}
          >
            {t("COMMON.NEXT")}
          </button>
        </div>
      )}

      <LocationFormModal
        isOpen={modalOpen}
        location={editingLocation}
        organizations={organizations}
        lockedOrganizationId={userOrgId}
        submitting={submitting}
        errorMessage={modalError}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
}