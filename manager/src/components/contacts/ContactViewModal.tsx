import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../../api/client";
import { useI18n } from "../../i18n";
import { EntityCrmActivitiesTab } from "../crm/EntityCrmActivitiesTab";

export interface ContactSummary {
  id: number;
  organization_id: number;
  firstname?: string | null;
  lastname?: string | null;
  company_name?: string | null;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
}

interface PropertyRow {
  id: number;
  property_number?: string | number | null;
  address?: string | null;
  adress?: string | null;
  city?: string | null;
  state?: string | null;
  zipcode?: string | null;
  country?: string | null;
  contact_id?: number | null;
  contact_ids?: number[] | null;
}

interface ContactViewModalProps {
  isOpen: boolean;
  contact: ContactSummary | null;
  crmRefreshToken?: number;
  onClose: () => void;
  onOpenCreateActivity: (ctx: {
    organization_id: number;
    property_id?: number | null;
    contact_id?: number | null;
  }) => void;
}

type ContactTab = "details" | "crm" | "properties";

function isPropertyLinkedToContact(prop: PropertyRow, contactId: number): boolean {
  const targetId = Number(contactId);
  if (Array.isArray(prop.contact_ids)) {
    return prop.contact_ids.some((id) => Number(id) === targetId);
  }
  if (prop.contact_id !== undefined && prop.contact_id !== null) {
    return Number(prop.contact_id) === targetId;
  }
  return false;
}

export function ContactViewModal({
  isOpen,
  contact,
  crmRefreshToken = 0,
  onClose,
  onOpenCreateActivity,
}: ContactViewModalProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<ContactTab>("details");

  const [properties, setProperties] = useState<PropertyRow[]>([]);
  const [loadingProps, setLoadingProps] = useState(false);
  const [propsError, setPropsError] = useState<string | null>(null);
  const [propertySearch, setPropertySearch] = useState("");

  const propertiesLoadedForContactRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab("details");
    setPropertySearch("");
    setProperties([]);
    setPropsError(null);
    propertiesLoadedForContactRef.current = null;
  }, [isOpen, contact?.id]);

  // Lazy load de l'onglet Propriétés uniquement au clic, avec cache par contact
  useEffect(() => {
    if (!isOpen || !contact || activeTab !== "properties") return;
    if (propertiesLoadedForContactRef.current === contact.id) return;

    let cancelled = false;
    setLoadingProps(true);
    setPropsError(null);

    apiRequest<PropertyRow[] | { items?: PropertyRow[] }>(
      `/properties?organization_id=${contact.organization_id}&contact_id=${contact.id}&page=1&per_page=100`
    )
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
        const linkedOnly = rows.filter((p) => isPropertyLinkedToContact(p, contact.id));
        setProperties(linkedOnly);
        propertiesLoadedForContactRef.current = contact.id;
      })
      .catch((err) => {
        if (cancelled) return;
        setPropsError(err instanceof Error ? err.message : t("CONTACT.PROPERTIES_LOAD_ERROR"));
      })
      .finally(() => {
        if (!cancelled) setLoadingProps(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, contact, activeTab, t]);

  const propertiesById = useMemo(() => {
    const map: Record<number, PropertyRow> = {};
    for (const p of properties) {
      map[p.id] = p;
    }
    return map;
  }, [properties]);

  const filteredProperties = useMemo(() => {
    const q = propertySearch.trim().toLowerCase();
    const base = !q
      ? properties
      : properties.filter((p) =>
          [
            p.property_number !== undefined && p.property_number !== null
              ? String(p.property_number)
              : null,
            p.address ?? p.adress,
            p.city,
            p.zipcode,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q)
        );
    return base.slice(0, 10);
  }, [properties, propertySearch]);

  if (!isOpen || !contact) return null;

  const fullName =
    [contact.firstname, contact.lastname].filter(Boolean).join(" ").trim() ||
    contact.company_name ||
    t("CONTACT.CONTACT_FALLBACK", { id: contact.id });

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: "820px" }}>
        <div className="modal-header">
          <div>
            <h2 className="panel-title">{fullName}</h2>
            <p style={{ margin: "0.2rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
              {[contact.company_name, contact.email, contact.city].filter(Boolean).join(" • ") || "—"}
            </p>
          </div>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {/* Navigation onglets */}
        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            borderBottom: "1px solid #e2e8f0",
            marginBottom: "1rem",
          }}
        >
          {(
            [
              { id: "details", label: t("CONTACT.TAB_DETAILS") },
              { id: "crm", label: t("CONTACT.TAB_CRM") },
              { id: "properties", label: t("CONTACT.TAB_PROPERTIES") },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: "0.55rem 0.9rem",
                  border: "none",
                  borderBottom: selected ? "2px solid #2563eb" : "2px solid transparent",
                  background: "transparent",
                  fontWeight: selected ? 600 : 400,
                  color: selected ? "#2563eb" : "#475569",
                  cursor: "pointer",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === "details" && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "0.75rem",
            }}
          >
            <div>
              <strong>ID :</strong> #{contact.id}
            </div>
            <div>
              <strong>{t("CONTACT.ORGANIZATION")} :</strong> #{contact.organization_id}
            </div>
            <div>
              <strong>{t("CONTACT.FIRSTNAME")} :</strong> {contact.firstname ?? "—"}
            </div>
            <div>
              <strong>{t("CONTACT.LASTNAME")} :</strong> {contact.lastname ?? "—"}
            </div>
            <div>
              <strong>{t("CONTACT.COMPANY")} :</strong> {contact.company_name ?? "—"}
            </div>
            <div>
              <strong>{t("CONTACT.COURRIEL")} :</strong> {contact.email ?? "—"}
            </div>
            <div>
              <strong>{t("CONTACT.PHONE")} :</strong> {contact.phone ?? "—"}
            </div>
            <div>
              <strong>{t("CONTACT.CITY")} :</strong> {contact.city ?? "—"}
            </div>
          </div>
        )}

        <EntityCrmActivitiesTab
          isActive={activeTab === "crm"}
          organizationId={contact.organization_id}
          contactId={contact.id}
          propertiesById={propertiesById}
          searchPlaceholder={t("CONTACT.CRM_FILTER_PLACEHOLDER")}
          refreshToken={crmRefreshToken}
          onCreateActivity={onOpenCreateActivity}
        />

        {activeTab === "properties" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <input
              type="text"
              className="form-input"
              placeholder={t("CONTACT.PROPERTY_SEARCH_PLACEHOLDER")}
              value={propertySearch}
              onChange={(e) => setPropertySearch(e.target.value)}
            />
            {propsError && <div className="login-error">{propsError}</div>}
            <div className="table-responsive" style={{ overflowX: "auto" }}>
              <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th>{t("CONTACT.PROPERTY_NUMBER_SHORT")}</th>
                    <th>{t("CONTACT.ADDRESS")}</th>
                    <th>{t("CONTACT.CITY")}</th>
                    <th>{t("CONTACT.ZIPCODE")}</th>
                    <th>{t("CONTACT.COUNTRY")}</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingProps ? (
                    <tr>
                      <td colSpan={5}>{t("COMMON.LOADING")}</td>
                    </tr>
                  ) : filteredProperties.length === 0 ? (
                    <tr>
                      <td colSpan={5}>{t("CONTACT.NO_LINKED_PROPERTIES")}</td>
                    </tr>
                  ) : (
                    filteredProperties.map((prop) => (
                      <tr key={prop.id}>
                        <td>{prop.property_number ?? `#${prop.id}`}</td>
                        <td>{prop.address ?? prop.adress ?? "—"}</td>
                        <td>{prop.city || "—"}</td>
                        <td>{prop.zipcode || "—"}</td>
                        <td>{prop.country || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}