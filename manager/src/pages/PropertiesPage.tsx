import { useCallback, useEffect, useState, type FormEvent } from "react";
import { crmApi } from "../api/crm";
import { useAuth } from "../auth/AuthContext";
import { auctionsApi } from "../api/auctions";
import { contactsApi } from "../api/contacts";
import { locationsApi } from "../api/locations";
import { organizationsApi } from "../api/organizations";
import { propertiesApi } from "../api/properties";
import {
  CrmActivityFormModal,
  type CrmActivityInitialContext,
} from "../components/crm/CrmActivityFormModal";
import { PropertyFormModal } from "../components/properties/PropertyFormModal";
import { PropertyImportModal } from "../components/properties/PropertyImportModal";
import { PropertyViewModal } from "../components/properties/PropertyViewModal";
import { useI18n } from "../i18n";
import type { AuctionItem } from "../types/auction";
import type { ContactItem } from "../types/contact";
import type {
  CrmActivity,
  CrmActivityCreatePayload,
  CrmActivityUpdatePayload,
} from "../types/crm";
import type { LocationItem } from "../types/location";
import type { OrganizationItem } from "../types/organization";
import {
  PROPERTY_STATUS_OPTIONS,
  type PaginationMeta,
  type PropertyCreatePayload,
  type PropertyItem,
  type PropertyUpdatePayload,
  type RegistrationDivisionOption,
} from "../types/property";

interface CrmModalState {
  open: boolean;
  activity: CrmActivity | null;
  initialContext?: CrmActivityInitialContext | null;
  submitting: boolean;
  error: string | null;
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

function mergeById<T extends { id: number }>(prev: T[], incoming: T[]): T[] {
  const map = new Map<number, T>();
  for (const item of prev) map.set(Number(item.id), item);
  for (const item of incoming) map.set(Number(item.id), item);
  return Array.from(map.values());
}

export function PropertiesPage() {
  const { t } = useI18n();
  const { hasPermission } = useAuth();

  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [auctions, setAuctions] = useState<AuctionItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [registrationDivisions, setRegistrationDivisions] = useState<
    RegistrationDivisionOption[]
  >([]);

  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedOrgId, setSelectedOrgId] = useState<number | "">("");
  const [selectedAuctionId, setSelectedAuctionId] = useState<number | "">("");
  const [statusFilter, setStatusFilter] = useState("");

  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [viewingProperty, setViewingProperty] = useState<PropertyItem | null>(null);
  const [editingProperty, setEditingProperty] = useState<PropertyItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [crmRefreshToken, setCrmRefreshToken] = useState(0);
  const [crmModal, setCrmModal] = useState<CrmModalState>({
    open: false,
    activity: null,
    initialContext: null,
    submitting: false,
    error: null,
  });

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

    auctionsApi
      .list({ page: 1, per_page: 100 })
      .then((res) => {
        if (!cancelled) setAuctions(res.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setAuctions([]);
      });

    locationsApi
      .list({ page: 1, per_page: 100 })
      .then((res) => {
        if (!cancelled) setLocations(res.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setLocations([]);
      });

    contactsApi
      .list({ page: 1, per_page: 100 })
      .then((res) => {
        if (!cancelled) setContacts(res.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setContacts([]);
      });

    propertiesApi
      .listRegistrationDivisions()
      .then((list) => {
        if (!cancelled) setRegistrationDivisions(list ?? []);
      })
      .catch(() => {
        if (!cancelled) setRegistrationDivisions([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const fetchProperties = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setPageError(null);
      try {
        const res = await propertiesApi.list({
          page: targetPage,
          per_page: meta.per_page,
          search: search || undefined,
          organization_id: selectedOrgId === "" ? undefined : Number(selectedOrgId),
          auction_id: selectedAuctionId === "" ? undefined : Number(selectedAuctionId),
          status: statusFilter || undefined,
        });
        setProperties(res.items ?? []);
        setMeta(
          res.meta ?? {
            page: targetPage,
            per_page: meta.per_page,
            total: (res.items ?? []).length,
            total_pages: 1,
          }
        );
      } catch (err) {
        setPageError(extractErrorMessage(err, "Erreur lors du chargement des propriétés."));
      } finally {
        setLoading(false);
      }
    },
    [meta.per_page, search, selectedOrgId, selectedAuctionId, statusFilter]
  );

  useEffect(() => {
    fetchProperties(1);
  }, [fetchProperties]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
  }

  function openCreateModal() {
    setEditingProperty(null);
    setModalError(null);
    setActionNotice(null);
    setModalOpen(true);
  }

  function openViewModal(prop: PropertyItem) {
    setActionNotice(null);
    setViewingProperty(prop);
  }

  async function openEditModal(prop: PropertyItem) {
    setModalError(null);
    setActionNotice(null);
    setEditingProperty(prop);
    setModalOpen(true);

    const orgId = Number(prop.organization_id);
    if (orgId) {
      contactsApi
        .list({
          page: 1,
          per_page: 100,
          organization_id: orgId,
        } as Parameters<typeof contactsApi.list>[0])
        .then((res) => {
          setContacts((prev) => mergeById(prev, res.items ?? []));
        })
        .catch(() => {});

      locationsApi
        .list({
          page: 1,
          per_page: 100,
          organization_id: orgId,
        } as Parameters<typeof locationsApi.list>[0])
        .then((res) => {
          setLocations((prev) => mergeById(prev, res.items ?? []));
        })
        .catch(() => {});
    }

    try {
      const fullProp = await propertiesApi.getById(prop.id);
      setEditingProperty(fullProp);
    } catch {
      // Garde la propriété déjà chargée en cas d'échec du détail
    }
  }

  function closeModal() {
    if (submitting) return;
    setModalOpen(false);
    setEditingProperty(null);
    setModalError(null);
  }

  async function handleModalSubmit(
    payload: PropertyCreatePayload | PropertyUpdatePayload,
    propertyId?: number
  ) {
    setSubmitting(true);
    setModalError(null);
    try {
      if (propertyId !== undefined) {
        await propertiesApi.update(propertyId, payload as PropertyUpdatePayload);
        setActionNotice(`${t("PROPERTY.EDIT")} #${propertyId} — ${t("COMMON.UPDATE")}`);
      } else {
        await propertiesApi.create(payload as PropertyCreatePayload);
        setActionNotice(`${t("PROPERTY.NEW")} — ${t("COMMON.CREATE")}`);
      }
      setModalOpen(false);
      setEditingProperty(null);
      await fetchProperties(meta.page);
    } catch (err) {
      setModalError(extractErrorMessage(err, "Erreur lors de l'enregistrement de la propriété."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteProperty(prop: PropertyItem) {
    if (!window.confirm(`Supprimer la propriété "${prop.property_number}" ?`)) return;

    setDeletingId(prop.id);
    setPageError(null);
    setActionNotice(null);

    try {
      await propertiesApi.remove(prop.id, true);
      setActionNotice(`Propriété "${prop.property_number}" supprimée.`);
      await fetchProperties(meta.page);
    } catch (err) {
      setPageError(extractErrorMessage(err, "Impossible de supprimer cette propriété."));
    } finally {
      setDeletingId(null);
    }
  }

  function handleOpenCreateCrmActivity(ctx: CrmActivityInitialContext) {
    setCrmModal({
      open: true,
      activity: null,
      initialContext: ctx,
      submitting: false,
      error: null,
    });
  }

  function handleCloseCrmModal() {
    if (crmModal.submitting) return;
    setCrmModal((prev) => ({ ...prev, open: false, error: null }));
  }

  async function handleCrmSubmit(
    payload: CrmActivityCreatePayload | CrmActivityUpdatePayload,
    activityId?: number
  ) {
    setCrmModal((prev) => ({ ...prev, submitting: true, error: null }));
    try {
      if (activityId !== undefined) {
        await crmApi.update(activityId, payload as CrmActivityUpdatePayload);
        setActionNotice(`Activité CRM #${activityId} mise à jour.`);
      } else {
        await crmApi.create(payload as CrmActivityCreatePayload);
        setActionNotice("Activité CRM créée.");
      }
      setCrmRefreshToken((n) => n + 1);
      setCrmModal({
        open: false,
        activity: null,
        initialContext: null,
        submitting: false,
        error: null,
      });
    } catch (err) {
      setCrmModal((prev) => ({
        ...prev,
        submitting: false,
        error: extractErrorMessage(err, "Erreur lors de l'enregistrement de l'activité CRM."),
      }));
    }
  }

  function getOrganizationName(orgId: number): string {
    const found = organizations.find((o) => o.id === orgId);
    return found ? found.name : `${t("PROPERTY.ORGANIZATION")} #${orgId}`;
  }

  function getAuctionName(aucId?: number | null): string {
    if (!aucId) return "—";
    const found = auctions.find((a) => a.id === aucId);
    return found ? found.name : `Encan #${aucId}`;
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
            {t("PROPERTY.TITLE")}
          </h1>
          <p style={{ margin: "0.25rem 0 0", color: "#64748b", fontSize: "0.875rem" }}>
            Gestion des propriétés ({meta.total} au total)
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
          {hasPermission(["PERM_IMPORT_PROPERTIES"]) && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setImportModalOpen(true)}
            >
              Importer des propriétés
            </button>
          )}
          <button type="button" className="btn-primary" onClick={openCreateModal}>
            + {t("PROPERTY.NEW")}
          </button>
        </div>
      </div>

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
          placeholder={`${t("COMMON.SEARCH")} (matricule, ville, adresse)...`}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        <select
          className="form-input"
          style={{ width: "200px" }}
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

        <select
          className="form-input"
          style={{ width: "200px" }}
          value={selectedAuctionId}
          onChange={(e) => setSelectedAuctionId(e.target.value ? Number(e.target.value) : "")}
        >
          <option value="">Tous les encans</option>
          {auctions.map((auc) => (
            <option key={auc.id} value={auc.id}>
              {auc.name}
            </option>
          ))}
        </select>

        <select
          className="form-input"
          style={{ width: "190px" }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">Tous les statuts</option>
          {PROPERTY_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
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
              <th>Matricule</th>
              <th>Statut</th>
              <th>Encan</th>
              <th>{t("PROPERTY.ORGANIZATION")}</th>
              <th>Ville</th>
              <th>{t("COMMON.ACTIONS")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7}>{t("COMMON.LOADING")}</td>
              </tr>
            ) : properties.length === 0 ? (
              <tr>
                <td colSpan={7}>Aucune propriété trouvée.</td>
              </tr>
            ) : (
              properties.map((prop) => (
                <tr key={prop.id}>
                  <td>{prop.id}</td>
                  <td>
                    <strong>{prop.property_number || "—"}</strong>
                  </td>
                  <td>{prop.status || "—"}</td>
                  <td>{getAuctionName(prop.auction_id)}</td>
                  <td>{getOrganizationName(prop.organization_id)}</td>
                  <td>{prop.city || "—"}</td>
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openViewModal(prop)}
                        disabled={deletingId === prop.id}
                      >
                        Voir / Fiche
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openEditModal(prop)}
                        disabled={deletingId === prop.id}
                      >
                        {t("COMMON.EDIT")}
                      </button>
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={() => handleDeleteProperty(prop)}
                        disabled={deletingId === prop.id}
                      >
                        {deletingId === prop.id ? t("COMMON.LOADING") : t("COMMON.DELETE")}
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
            onClick={() => fetchProperties(meta.page - 1)}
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
            onClick={() => fetchProperties(meta.page + 1)}
          >
            Suivant
          </button>
        </div>
      )}

      <PropertyViewModal
        isOpen={viewingProperty !== null}
        property={viewingProperty}
        organizations={organizations}
        auctions={auctions}
        locations={locations}
        crmRefreshToken={crmRefreshToken}
        onClose={() => setViewingProperty(null)}
        onOpenCreateActivity={handleOpenCreateCrmActivity}
      />

      <PropertyFormModal
        isOpen={modalOpen}
        property={editingProperty}
        organizations={organizations}
        auctions={auctions}
        locations={locations}
        contacts={contacts}
        registrationDivisions={registrationDivisions}
        submitting={submitting}
        errorMessage={modalError}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />

      <PropertyImportModal
        isOpen={importModalOpen}
        organizations={organizations}
        auctions={auctions}
        onClose={() => setImportModalOpen(false)}
        onImported={async () => {
          setActionNotice("Import des propriétés confirmé.");
          await fetchProperties(1);
        }}
      />

      <CrmActivityFormModal
        isOpen={crmModal.open}
        activity={crmModal.activity}
        initialContext={crmModal.initialContext}
        submitting={crmModal.submitting}
        errorMessage={crmModal.error}
        onClose={handleCloseCrmModal}
        onSubmit={handleCrmSubmit}
      />
    </div>
  );
}