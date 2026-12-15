import { useCallback, useEffect, useState, type FormEvent } from "react";
import { contactsApi } from "../api/contacts";
import { locationsApi } from "../api/locations";
import { organizationsApi } from "../api/organizations";
import { ContactFormModal } from "../components/contacts/ContactFormModal";
import { useI18n } from "../i18n";
import type {
  ContactCreatePayload,
  ContactItem,
  ContactUpdatePayload,
  PaginationMeta,
} from "../types/contact";
import type { LocationItem } from "../types/location";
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

function formatContactDisplayName(contact: ContactItem): string {
  const fullName = [contact.firstname, contact.lastname].filter(Boolean).join(" ").trim();
  if (fullName && contact.company_name) {
    return `${fullName} (${contact.company_name})`;
  }
  return fullName || contact.company_name || contact.email || `Contact #${contact.id}`;
}

export function ContactsPage() {
  const { t } = useI18n();

  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedOrgId, setSelectedOrgId] = useState<number | "">("");
  const [cityFilter, setCityFilter] = useState("");
  const [uncollectedTaxesFilter, setUncollectedTaxesFilter] = useState<"" | "true" | "false">("");

  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactItem | null>(null);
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

    locationsApi
      .list({ page: 1, per_page: 100 })
      .then((res) => {
        if (!cancelled) setLocations(res.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setLocations([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const fetchContacts = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setPageError(null);
      try {
        const res = await contactsApi.list({
          page: targetPage,
          per_page: meta.per_page,
          search: search || undefined,
          organization_id: selectedOrgId === "" ? undefined : Number(selectedOrgId),
          city: cityFilter.trim() || undefined,
          uncollected_taxes:
            uncollectedTaxesFilter === "" ? undefined : uncollectedTaxesFilter === "true",
        });
        setContacts(res.items ?? []);
        setMeta(
          res.meta ?? {
            page: targetPage,
            per_page: meta.per_page,
            total: (res.items ?? []).length,
            total_pages: 1,
          }
        );
      } catch (err) {
        setPageError(extractErrorMessage(err, "Erreur lors du chargement des contacts."));
      } finally {
        setLoading(false);
      }
    },
    [meta.per_page, search, selectedOrgId, cityFilter, uncollectedTaxesFilter]
  );

  useEffect(() => {
    fetchContacts(1);
  }, [fetchContacts]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
  }

  function openCreateModal() {
    setEditingContact(null);
    setModalError(null);
    setActionNotice(null);
    setModalOpen(true);
  }

  async function openEditModal(contact: ContactItem) {
    setModalError(null);
    setActionNotice(null);
    setEditingContact(contact);
    setModalOpen(true);

    try {
      const fullContact = await contactsApi.getById(contact.id);
      setEditingContact(fullContact);
    } catch {
      // Conserve l'objet courant si getById échoue
    }
  }

  function closeModal() {
    if (submitting) return;
    setModalOpen(false);
    setEditingContact(null);
    setModalError(null);
  }

  async function handleModalSubmit(
    payload: ContactCreatePayload | ContactUpdatePayload,
    contactId?: number,
    allowDuplicate = false
  ) {
    setSubmitting(true);
    setModalError(null);
    try {
      if (contactId !== undefined) {
        await contactsApi.update(contactId, payload as ContactUpdatePayload);
        setActionNotice(`${t("CONTACT.EDIT")} #${contactId} — ${t("COMMON.UPDATE")}`);
      } else {
        await contactsApi.create(payload as ContactCreatePayload, allowDuplicate);
        setActionNotice(`${t("CONTACT.NEW")} — ${t("COMMON.CREATE")}`);
      }
      setModalOpen(false);
      setEditingContact(null);
      await fetchContacts(meta.page);
    } catch (err) {
      setModalError(extractErrorMessage(err, "Erreur lors de l'enregistrement du contact."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteContact(contact: ContactItem) {
    const label = formatContactDisplayName(contact);
    if (!window.confirm(`Supprimer le contact "${label}" ?`)) return;

    setDeletingId(contact.id);
    setPageError(null);
    setActionNotice(null);

    try {
      await contactsApi.remove(contact.id, true);
      setActionNotice(`Contact "${label}" supprimé.`);
      await fetchContacts(meta.page);
    } catch (err) {
      setPageError(extractErrorMessage(err, "Impossible de supprimer ce contact."));
    } finally {
      setDeletingId(null);
    }
  }

  function getOrganizationName(orgId: number): string {
    const found = organizations.find((o) => o.id === orgId);
    return found ? found.name : `${t("CONTACT.ORGANIZATION")} #${orgId}`;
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
            {t("CONTACT.TITLE")}
          </h1>
          <p style={{ margin: "0.25rem 0 0", color: "#64748b", fontSize: "0.875rem" }}>
            Gestion des contacts / propriétaires ({meta.total} au total)
          </p>
        </div>

        <button type="button" className="btn-primary" onClick={openCreateModal}>
          + {t("CONTACT.NEW")}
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
          flexWrap: "wrap",
        }}
      >
        <input
          type="text"
          className="form-input"
          style={{ flex: 1, minWidth: "200px" }}
          placeholder={`${t("COMMON.SEARCH")} (nom, entreprise, courriel, téléphone)...`}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        <select
          className="form-input"
          style={{ width: "210px" }}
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

        <input
          type="text"
          className="form-input"
          style={{ width: "160px" }}
          placeholder="Ville"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
        />

        <select
          className="form-input"
          style={{ width: "180px" }}
          value={uncollectedTaxesFilter}
          onChange={(e) =>
            setUncollectedTaxesFilter(e.target.value as "" | "true" | "false")
          }
        >
          <option value="">Taxes (tous)</option>
          <option value="true">Taxes impayées</option>
          <option value="false">Sans taxes impayées</option>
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
              <th>Contact / Entreprise</th>
              <th>{t("CONTACT.ORGANIZATION")}</th>
              <th>Courriel</th>
              <th>Téléphone</th>
              <th>Ville</th>
              <th>Taxes</th>
              <th>{t("COMMON.ACTIONS")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8}>{t("COMMON.LOADING")}</td>
              </tr>
            ) : contacts.length === 0 ? (
              <tr>
                <td colSpan={8}>Aucun contact trouvé.</td>
              </tr>
            ) : (
              contacts.map((contact) => (
                <tr key={contact.id}>
                  <td>{contact.id}</td>
                  <td>
                    <strong>{formatContactDisplayName(contact)}</strong>
                  </td>
                  <td>{getOrganizationName(contact.organization_id)}</td>
                  <td>{contact.email || "—"}</td>
                  <td>{contact.phone || "—"}</td>
                  <td>{contact.city || "—"}</td>
                  <td>
                    {contact.uncollected_taxes ? (
                      <span
                        style={{
                          padding: "0.15rem 0.5rem",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          backgroundColor: "#fee2e2",
                          color: "#991b1b",
                        }}
                      >
                        Impayées
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openEditModal(contact)}
                        disabled={deletingId === contact.id}
                      >
                        {t("COMMON.EDIT")}
                      </button>
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={() => handleDeleteContact(contact)}
                        disabled={deletingId === contact.id}
                      >
                        {deletingId === contact.id ? t("COMMON.LOADING") : t("COMMON.DELETE")}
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
            onClick={() => fetchContacts(meta.page - 1)}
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
            onClick={() => fetchContacts(meta.page + 1)}
          >
            Suivant
          </button>
        </div>
      )}

      <ContactFormModal
        isOpen={modalOpen}
        contact={editingContact}
        organizations={organizations}
        locations={locations}
        submitting={submitting}
        errorMessage={modalError}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
}