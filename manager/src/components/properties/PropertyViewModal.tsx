import { useEffect, useMemo, useRef, useState } from "react";
import { contactsApi } from "../../api/contacts";
import { propertiesApi } from "../../api/properties";
import { useI18n } from "../../i18n";
import type { AuctionItem } from "../../types/auction";
import type { ContactItem } from "../../types/contact";
import type { LocationItem } from "../../types/location";
import type { OrganizationItem } from "../../types/organization";
import type { PropertyItem } from "../../types/property";
import { EntityCrmActivitiesTab } from "../crm/EntityCrmActivitiesTab";
import { PropertyStatusBadge } from "./PropertyStatusBadge";

interface BatchNumberItem {
  value?: string | number | null;
}

interface DesignationTranslate {
  fr?: string | null;
  en?: string | null;
}

type PropertyDetail = Omit<
  PropertyItem,
  "taxable" | "locations" | "contact_ids" | "location_ids"
> & {
  contact_id?: number | null;
  location_id?: number | null;
  adress?: string | null;
  address?: string | null;
  registration_number?: string | null;
  property_type?: string | null;
  slug?: string | null;
  designation?: string | null;
  designation_fr?: string | null;
  designation_en?: string | null;
  designation_translate?: DesignationTranslate | null;
  lot_numbers?: Array<string | number> | string | null;
  batch_numbers?: Array<BatchNumberItem | string | number> | null;
  mrc_fees?: number | string | null;
  school_tax?: number | string | null;
  municipal_tax?: number | string | null;
  owed_taxes_school_board?: number | string | null;
  owed_taxes_municipality?: number | string | null;
  initial_bid?: number | string | null;
  bid_starting_amount?: number | string | null;
  acquisition_number?: string | null;
  acquisition_mode?: string | null;
  acquisition_method?: string | null;
  active?: boolean | null;
  is_active?: boolean | null;
  taxable?: boolean | null;
  auto_mrc_fees?: boolean | null;
  is_mrc_fees_automatic?: boolean | null;
  auto_initial_bid?: boolean | null;
  is_starting_amount_automatic?: boolean | null;
  excerpt?: string | null;
  location_ids?: number[] | null;
  locations?: LocationItem[] | null;
  contact_ids?: number[] | null;
  contacts?: ContactItem[] | null;
  owners?: ContactItem[] | null;
};

interface PropertyViewModalProps {
  isOpen: boolean;
  property: PropertyItem | null;
  organizations?: OrganizationItem[];
  auctions?: AuctionItem[];
  locations?: LocationItem[];
  crmRefreshToken?: number;
  onClose: () => void;
  onOpenCreateActivity: (ctx: {
    organization_id: number;
    property_id?: number | null;
    contact_id?: number | null;
  }) => void;
}

type PropertyTab = "details" | "crm" | "owners";

function formatLotNumbers(detail: PropertyDetail): string {
  if (Array.isArray(detail.batch_numbers) && detail.batch_numbers.length > 0) {
    const values = detail.batch_numbers
      .map((b) => (typeof b === "object" && b !== null ? b.value : b))
      .map((v) => (v === null || v === undefined ? "" : String(v).trim()))
      .filter((v) => v.length > 0);
    if (values.length > 0) return values.join(", ");
  }
  const lots = detail.lot_numbers;
  if (!lots) return "—";
  if (Array.isArray(lots)) return lots.length ? lots.join(", ") : "—";
  return String(lots).trim() || "—";
}

function formatBool(val?: boolean | null): string {
  if (val === true) return "Oui";
  if (val === false) return "Non";
  return "—";
}

export function PropertyViewModal({
  isOpen,
  property,
  organizations = [],
  auctions = [],
  locations = [],
  crmRefreshToken = 0,
  onClose,
  onOpenCreateActivity,
}: PropertyViewModalProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<PropertyTab>("details");

  const [detail, setDetail] = useState<PropertyDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [resolvedOwners, setResolvedOwners] = useState<ContactItem[]>([]);
  const [loadingOwners, setLoadingOwners] = useState(false);
  const [ownersError, setOwnersError] = useState<string | null>(null);
  const [ownerSearch, setOwnerSearch] = useState("");

  const loadedDetailForPropertyRef = useRef<number | null>(null);
  const loadedOwnersForPropertyRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen || !property) return;
    setActiveTab("details");
    setOwnerSearch("");
    setDetailError(null);
    setOwnersError(null);
    setDetail(property as PropertyDetail);
    setResolvedOwners([]);
    loadedDetailForPropertyRef.current = null;
    loadedOwnersForPropertyRef.current = null;
  }, [isOpen, property]);

  // Chargement unique du détail complet (avec contact_ids & location_ids)
  useEffect(() => {
    if (!isOpen || !property) return;
    if (activeTab !== "details" && activeTab !== "owners") return;
    if (loadedDetailForPropertyRef.current === property.id) return;

    let cancelled = false;
    setLoadingDetail(true);
    setDetailError(null);

    propertiesApi
      .getById(property.id)
      .then((full) => {
        if (cancelled) return;
        setDetail((prev) => ({
          ...(prev ?? (property as PropertyDetail)),
          ...(full as PropertyDetail),
        }));
        loadedDetailForPropertyRef.current = property.id;
      })
      .catch((err) => {
        if (cancelled) return;
        setDetailError(
          err instanceof Error ? err.message : "Erreur lors du chargement des détails."
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, property, activeTab]);

  const current = detail ?? (property as PropertyDetail | null);

  // Lazy load des propriétaires liés via contact_ids uniquement sur l'onglet "owners"
  useEffect(() => {
    if (!isOpen || !current || activeTab !== "owners") return;
    if (loadedDetailForPropertyRef.current !== current.id && loadingDetail) return;

    const ids = Array.from(
      new Set(
        (current.contact_ids ?? [])
          .map((id) => Number(id))
          .filter((id) => Number.isFinite(id) && id > 0)
      )
    );

    if (ids.length === 0) {
      setResolvedOwners([]);
      loadedOwnersForPropertyRef.current = current.id;
      return;
    }

    if (loadedOwnersForPropertyRef.current === current.id) return;

    let cancelled = false;
    setLoadingOwners(true);
    setOwnersError(null);

    (async () => {
      try {
        const idSet = new Set(ids);
        const mergedMap = new Map<number, ContactItem>();

        for (const row of [...(current.contacts ?? []), ...(current.owners ?? [])]) {
          if (row && typeof row.id === "number" && idSet.has(Number(row.id))) {
            mergedMap.set(Number(row.id), row);
          }
        }

        if (mergedMap.size < ids.length) {
          try {
            const listRes = await contactsApi.list({
              page: 1,
              per_page: 100,
              organization_id: current.organization_id,
            } as Parameters<typeof contactsApi.list>[0]);
            for (const row of listRes.items ?? []) {
              if (row && typeof row.id === "number" && idSet.has(Number(row.id))) {
                mergedMap.set(Number(row.id), row);
              }
            }
          } catch {
            // Repli sur getById ci-dessous
          }
        }

        const missingIds = ids.filter((id) => !mergedMap.has(id));
        if (missingIds.length > 0) {
          const fetched = await Promise.all(
            missingIds.map((id) => contactsApi.getById(id).catch(() => null))
          );
          for (const row of fetched) {
            if (row && typeof row.id === "number") {
              mergedMap.set(Number(row.id), row);
            }
          }
        }

        if (cancelled) return;
        const finalOwners = ids
          .map((id) => mergedMap.get(id))
          .filter((row): row is ContactItem => Boolean(row));

        setResolvedOwners(finalOwners);
        loadedOwnersForPropertyRef.current = current.id;
      } catch (err) {
        if (cancelled) return;
        setOwnersError(
          err instanceof Error ? err.message : "Erreur lors du chargement des propriétaires."
        );
      } finally {
        if (!cancelled) setLoadingOwners(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, current, activeTab, loadingDetail]);

  const organizationLabel = useMemo(() => {
    if (!current) return "—";
    const org = organizations.find((o) => o.id === current.organization_id);
    return org ? org.name : `Organisation #${current.organization_id}`;
  }, [current, organizations]);

  const auctionLabel = useMemo(() => {
    if (!current?.auction_id) return "—";
    const auc = auctions.find((a) => a.id === current.auction_id);
    return auc ? auc.name : `Encan #${current.auction_id}`;
  }, [current, auctions]);

  const resolvedLocations = useMemo(() => {
    if (!current) return [];
    if (Array.isArray(current.locations) && current.locations.length > 0) {
      return current.locations;
    }
    const ids = new Set<number>(
      Array.isArray(current.location_ids) ? current.location_ids.map(Number) : []
    );
    if (current.location_id) ids.add(Number(current.location_id));
    if (ids.size === 0) return [];
    return locations.filter((loc) => ids.has(Number(loc.id)));
  }, [current, locations]);

  const contactsById = useMemo(() => {
    const map: Record<
      number,
      { first_name?: string | null; last_name?: string | null; company_name?: string | null }
    > = {};
    for (const o of resolvedOwners) {
      map[o.id] = {
        first_name: o.firstname ?? null,
        last_name: o.lastname ?? null,
        company_name: o.company_name ?? null,
      };
    }
    return map;
  }, [resolvedOwners]);

  const filteredOwners = useMemo(() => {
    const q = ownerSearch.trim().toLowerCase();
    const base = !q
      ? resolvedOwners
      : resolvedOwners.filter((o) =>
          [o.firstname, o.lastname, o.company_name]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q)
        );
    return base.slice(0, 10);
  }, [resolvedOwners, ownerSearch]);

  if (!isOpen || !current) return null;

  const ownersCount =
    loadedOwnersForPropertyRef.current === current.id
      ? resolvedOwners.length
      : (current.contact_ids?.length ?? 0);

  const designationFr =
    current.designation_translate?.fr ??
    current.designation_fr ??
    current.designation ??
    "—";
  const designationEn = current.designation_translate?.en ?? current.designation_en ?? "—";
  const schoolTax = current.owed_taxes_school_board ?? current.school_tax ?? "—";
  const municipalTax = current.owed_taxes_municipality ?? current.municipal_tax ?? "—";
  const initialBid = current.bid_starting_amount ?? current.initial_bid ?? "—";
  const acquisitionMode = current.acquisition_method ?? current.acquisition_mode ?? "—";
  const isActiveFlag = current.active ?? current.is_active;
  const autoMrcFlag = current.is_mrc_fees_automatic ?? current.auto_mrc_fees;
  const autoBidFlag = current.is_starting_amount_automatic ?? current.auto_initial_bid;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: "880px" }}>
        <div className="modal-header">
          <div>
            <h2 className="panel-title">
              Propriété {current.property_number ? `#${current.property_number}` : `#${current.id}`}
            </h2>
            <p style={{ margin: "0.2rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
              {organizationLabel} • {auctionLabel}
            </p>
          </div>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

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
              { id: "details", label: "Détails" },
              { id: "crm", label: "Activités CRM" },
              { id: "owners", label: `Propriétaires` },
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
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {detailError && <div className="login-error">{detailError}</div>}
            {loadingDetail && (
              <div style={{ fontSize: "0.85rem", color: "#64748b" }}>{t("COMMON.LOADING")}</div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "0.75rem",
              }}
            >
              <div><strong>Matricule :</strong> {current.property_number ?? "—"}</div>
              <div><strong>Statut :</strong> <PropertyStatusBadge status={current.status} /></div>
              <div><strong>Origine :</strong> {current.origin ?? "—"}</div>
              <div><strong>N° d'enregistrement :</strong> {current.registration_number ?? "—"}</div>
              <div><strong>Type de propriété :</strong> {current.property_type ?? "—"}</div>
              <div><strong>Slug :</strong> {current.slug ?? "—"}</div>
              <div><strong>Organisation :</strong> {organizationLabel}</div>
              <div><strong>Encan :</strong> {auctionLabel}</div>
              <div><strong>Ville :</strong> {current.city ?? "—"}</div>
              <div style={{ gridColumn: "1 / -1" }}>
                <strong>Adresse :</strong> {current.address ?? current.adress ?? "—"}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: "0.75rem",
                padding: "0.75rem",
                border: "1px solid #e2e8f0",
                borderRadius: "0.5rem",
              }}
            >
              <div>
                <strong>Désignation (FR) :</strong>
                <p style={{ margin: "0.25rem 0 0", whiteSpace: "pre-wrap" }}>{designationFr}</p>
              </div>
              <div>
                <strong>Désignation (EN) :</strong>
                <p style={{ margin: "0.25rem 0 0", whiteSpace: "pre-wrap" }}>{designationEn}</p>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "0.75rem",
              }}
            >
              <div><strong>Numéros de lots :</strong> {formatLotNumbers(current)}</div>
              <div><strong>Frais MRC :</strong> {current.mrc_fees ?? "—"}</div>
              <div><strong>Taxes commission scolaire :</strong> {schoolTax}</div>
              <div><strong>Taxes municipalité :</strong> {municipalTax}</div>
              <div><strong>Mise initiale :</strong> {initialBid}</div>
              <div><strong>N° d'acquisition :</strong> {current.acquisition_number ?? "—"}</div>
              <div><strong>Mode d'acquisition :</strong> {acquisitionMode}</div>
              <div style={{ gridColumn: "span 2" }}>
                <strong>Localisations :</strong>{" "}
                {resolvedLocations.length > 0
                  ? resolvedLocations.map((l) => l.name || `#${l.id}`).join(", ")
                  : "—"}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: "1.25rem",
                flexWrap: "wrap",
                fontSize: "0.9rem",
              }}
            >
              <span><strong>Actif :</strong> {formatBool(isActiveFlag)}</span>
              <span><strong>Taxable :</strong> {formatBool(current.taxable)}</span>
              <span><strong>Frais MRC auto :</strong> {formatBool(autoMrcFlag)}</span>
              <span><strong>Mise initiale auto :</strong> {formatBool(autoBidFlag)}</span>
            </div>

            <div>
              <strong>Extrait :</strong>
              <p style={{ margin: "0.25rem 0 0", whiteSpace: "pre-wrap" }}>
                {current.excerpt ?? "—"}
              </p>
            </div>
          </div>
        )}

        <EntityCrmActivitiesTab
          isActive={activeTab === "crm"}
          organizationId={current.organization_id}
          propertyId={current.id}
          contactsById={contactsById}
          searchPlaceholder="Filtrer par prénom, nom, entreprise du contact..."
          refreshToken={crmRefreshToken}
          onCreateActivity={onOpenCreateActivity}
        />

        {activeTab === "owners" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <input
              type="text"
              className="form-input"
              placeholder="Rechercher par prénom, nom, entreprise..."
              value={ownerSearch}
              onChange={(e) => setOwnerSearch(e.target.value)}
            />
            {(ownersError || detailError) && (
              <div className="login-error">{ownersError || detailError}</div>
            )}
            <div className="table-responsive" style={{ overflowX: "auto" }}>
              <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th>Entreprise</th>
                    <th>Prénom</th>
                    <th>Nom</th>
                    <th>Adresse</th>
                    <th>Ville</th>
                    <th>Code postal</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingDetail || loadingOwners ? (
                    <tr>
                      <td colSpan={6}>{t("COMMON.LOADING")}</td>
                    </tr>
                  ) : filteredOwners.length === 0 ? (
                    <tr>
                      <td colSpan={6}>Aucun propriétaire lié à cette propriété.</td>
                    </tr>
                  ) : (
                    filteredOwners.map((owner) => (
                      <tr key={owner.id}>
                        <td>{owner.company_name || "—"}</td>
                        <td>{owner.firstname || "—"}</td>
                        <td>{owner.lastname || "—"}</td>
                        <td>{owner.address || "—"}</td>
                        <td>{owner.city || "—"}</td>
                        <td>{owner.zipcode || "—"}</td>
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