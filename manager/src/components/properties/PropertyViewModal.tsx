import { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  ClipboardList,
  DollarSign,
  FileText,
  Info,
  MapPin,
  Users,
  X,
} from "lucide-react";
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

function formatBool(
  val: boolean | null | undefined,
  t: (key: string) => string
): string {
  if (val === true) return t("PROPERTY.YES");
  if (val === false) return t("PROPERTY.NO");
  return "—";
}

function formatMoney(val: number | string | null | undefined, locale: string): string {
  if (val === null || val === undefined || val === "") return "—";
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  const intlLocale = locale === "en" ? "en-CA" : "fr-CA";
  return `${num.toLocaleString(intlLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} $`;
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
  const { t, locale } = useI18n();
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

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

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
          err instanceof Error ? err.message : t("PROPERTY.DETAIL_LOAD_ERROR")
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, property, activeTab, t]);

  const current = detail ?? (property as PropertyDetail | null);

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

        for (const row of [
          ...(current.contacts ?? []),
          ...(current.owners ?? []),
        ]) {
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
              if (
                row &&
                typeof row.id === "number" &&
                idSet.has(Number(row.id))
              ) {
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
          err instanceof Error ? err.message : t("PROPERTY.OWNERS_LOAD_ERROR")
        );
      } finally {
        if (!cancelled) setLoadingOwners(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, current, activeTab, loadingDetail, t]);

  const organizationLabel = useMemo(() => {
    if (!current) return "—";
    const org = organizations.find((o) => o.id === current.organization_id);
    return org
      ? org.name
      : t("PROPERTY.ORG_FALLBACK", { id: current.organization_id });
  }, [current, organizations, t]);

  const auctionLabel = useMemo(() => {
    if (!current?.auction_id) return "—";
    const auc = auctions.find((a) => a.id === current.auction_id);
    return auc
      ? auc.name
      : t("PROPERTY.AUCTION_FALLBACK", { id: current.auction_id });
  }, [current, auctions, t]);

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
      {
        first_name?: string | null;
        last_name?: string | null;
        company_name?: string | null;
      }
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

  const designationFr =
    current.designation_translate?.fr ??
    current.designation_fr ??
    current.designation ??
    "—";
  const designationEn =
    current.designation_translate?.en ?? current.designation_en ?? "—";
  const schoolTax = current.owed_taxes_school_board ?? current.school_tax;
  const municipalTax = current.owed_taxes_municipality ?? current.municipal_tax;
  const initialBid = current.bid_starting_amount ?? current.initial_bid;
  const acquisitionMode =
    current.acquisition_method ?? current.acquisition_mode ?? "—";
  const isActiveFlag = current.active ?? current.is_active;
  const autoMrcFlag = current.is_mrc_fees_automatic ?? current.auto_mrc_fees;
  const autoBidFlag =
    current.is_starting_amount_automatic ?? current.auto_initial_bid;

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <header className="drawer-header">
          <div className="drawer-header__main">
            <div className="drawer-title-row">
              <h2 className="drawer-title">
                {t("PROPERTY.PROPERTY_SHEET_TITLE", {
                  number: current.property_number ?? current.id,
                })}
              </h2>
              <PropertyStatusBadge status={current.status} />
            </div>
            <p className="drawer-subtitle">
              <Building2 size={14} />
              <span>{organizationLabel}</span>
              <span className="drawer-dot">•</span>
              <span>{auctionLabel}</span>
            </p>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label={t("COMMON.CLOSE")}
            title={t("COMMON.CLOSE")}
          >
            <X size={20} />
          </button>
        </header>

        <nav className="drawer-tabs" role="tablist">
          {(
            [
              { id: "details", label: t("PROPERTY.TAB_DETAILS"), icon: Info },
              { id: "crm", label: t("PROPERTY.TAB_CRM"), icon: ClipboardList },
              { id: "owners", label: t("PROPERTY.TAB_OWNERS"), icon: Users },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`drawer-tab ${selected ? "drawer-tab--active" : ""}`}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="drawer-body">
          {activeTab === "details" && (
            <div className="drawer-sections">
              {detailError && <div className="login-error">{detailError}</div>}
              {loadingDetail && (
                <div className="drawer-loading">{t("COMMON.LOADING")}</div>
              )}

              <section className="drawer-section">
                <h3 className="drawer-section-title">
                  <Info size={16} />
                  <span>{t("PROPERTY.GENERAL_INFO")}</span>
                </h3>
                <div className="drawer-info-grid">
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.PROPERTY_NUMBER")}
                    </span>
                    <span className="drawer-field-value">
                      {current.property_number ?? "—"}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.STATUS")}
                    </span>
                    <span className="drawer-field-value">
                      <PropertyStatusBadge status={current.status} />
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.ORIGIN")}
                    </span>
                    <span className="drawer-field-value">
                      {current.origin ?? "—"}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.REGISTRATION_NUMBER")}
                    </span>
                    <span className="drawer-field-value">
                      {current.registration_number ?? "—"}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.PROPERTY_TYPE")}
                    </span>
                    <span className="drawer-field-value">
                      {current.property_type ?? "—"}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.CITY")}
                    </span>
                    <span className="drawer-field-value">
                      {current.city ?? "—"}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.ORGANIZATION")}
                    </span>
                    <span className="drawer-field-value">
                      {organizationLabel}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.AUCTION")}
                    </span>
                    <span className="drawer-field-value">{auctionLabel}</span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.BATCH_NUMBERS")}
                    </span>
                    <span className="drawer-field-value">
                      {formatLotNumbers(current)}
                    </span>
                  </div>
                  <div className="drawer-field drawer-field--full">
                    <span className="drawer-field-label">
                      {t("PROPERTY.ADDRESS")}
                    </span>
                    <span className="drawer-field-value">
                      {current.address ?? current.adress ?? "—"}
                    </span>
                  </div>
                  <div className="drawer-field drawer-field--full">
                    <span className="drawer-field-label">
                      {t("PROPERTY.SLUG")}
                    </span>
                    <span className="drawer-field-value drawer-field-value--mono">
                      {current.slug ?? "—"}
                    </span>
                  </div>
                </div>
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">
                  <MapPin size={16} />
                  <span>{t("PROPERTY.LOCATIONS")}</span>
                </h3>
                {resolvedLocations.length > 0 ? (
                  <div className="drawer-chips">
                    {resolvedLocations.map((loc) => (
                      <span key={loc.id} className="drawer-chip">
                        <MapPin size={13} />
                        {loc.name || `#${loc.id}`}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="drawer-empty-text">
                    {t("PROPERTY.NO_LOCATIONS")}
                  </p>
                )}
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">
                  <DollarSign size={16} />
                  <span>{t("PROPERTY.AMOUNTS_AND_ACQUISITION")}</span>
                </h3>
                <div className="drawer-info-grid">
                  <div className="drawer-field drawer-field--highlight">
                    <span className="drawer-field-label">
                      {t("PROPERTY.INITIAL_BID")}
                    </span>
                    <span className="drawer-field-value">
                      {formatMoney(initialBid, locale)}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.MRC_FEES")}
                    </span>
                    <span className="drawer-field-value">
                      {formatMoney(current.mrc_fees, locale)}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.SCHOOL_TAX")}
                    </span>
                    <span className="drawer-field-value">
                      {formatMoney(schoolTax, locale)}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.MUNICIPAL_TAX")}
                    </span>
                    <span className="drawer-field-value">
                      {formatMoney(municipalTax, locale)}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.ACQUISITION_NUMBER")}
                    </span>
                    <span className="drawer-field-value">
                      {current.acquisition_number ?? "—"}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="drawer-field-label">
                      {t("PROPERTY.ACQUISITION_METHOD")}
                    </span>
                    <span className="drawer-field-value">
                      {acquisitionMode}
                    </span>
                  </div>
                </div>

                <div className="drawer-flags">
                  <span
                    className={`drawer-flag ${
                      isActiveFlag ? "drawer-flag--yes" : "drawer-flag--no"
                    }`}
                  >
                    {t("PROPERTY.ACTIVE")} : {formatBool(isActiveFlag, t)}
                  </span>
                  <span
                    className={`drawer-flag ${
                      current.taxable ? "drawer-flag--yes" : "drawer-flag--no"
                    }`}
                  >
                    {t("PROPERTY.TAXABLE")} : {formatBool(current.taxable, t)}
                  </span>
                  <span
                    className={`drawer-flag ${
                      autoMrcFlag ? "drawer-flag--yes" : "drawer-flag--no"
                    }`}
                  >
                    {t("PROPERTY.MRC_FEES_AUTO_SHORT")} :{" "}
                    {formatBool(autoMrcFlag, t)}
                  </span>
                  <span
                    className={`drawer-flag ${
                      autoBidFlag ? "drawer-flag--yes" : "drawer-flag--no"
                    }`}
                  >
                    {t("PROPERTY.INITIAL_BID_AUTO_SHORT")} :{" "}
                    {formatBool(autoBidFlag, t)}
                  </span>
                </div>
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">
                  <FileText size={16} />
                  <span>{t("PROPERTY.DESIGNATIONS_AND_EXCERPT")}</span>
                </h3>
                <div className="drawer-designation-grid">
                  <div className="drawer-designation-box">
                    <span className="drawer-field-label">
                      {t("PROPERTY.DESIGNATION_FR")}
                    </span>
                    <p>{designationFr}</p>
                  </div>
                  <div className="drawer-designation-box">
                    <span className="drawer-field-label">
                      {t("PROPERTY.DESIGNATION_EN")}
                    </span>
                    <p>{designationEn}</p>
                  </div>
                </div>
                <div className="drawer-designation-box">
                  <span className="drawer-field-label">
                    {t("PROPERTY.EXCERPT")}
                  </span>
                  <p>{current.excerpt ?? "—"}</p>
                </div>
              </section>
            </div>
          )}

          <EntityCrmActivitiesTab
            isActive={activeTab === "crm"}
            organizationId={current.organization_id}
            propertyId={current.id}
            contactsById={contactsById}
            searchPlaceholder={t("PROPERTY.FILTER_CRM_PLACEHOLDER")}
            refreshToken={crmRefreshToken}
            onCreateActivity={onOpenCreateActivity}
          />

          {activeTab === "owners" && (
            <div className="drawer-sections">
              <input
                type="text"
                className="form-input"
                placeholder={t("PROPERTY.SEARCH_OWNER_PLACEHOLDER")}
                value={ownerSearch}
                onChange={(e) => setOwnerSearch(e.target.value)}
              />
              {(ownersError || detailError) && (
                <div className="login-error">{ownersError || detailError}</div>
              )}
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t("PROPERTY.OWNER_COMPANY")}</th>
                      <th>{t("PROPERTY.OWNER_FIRSTNAME")}</th>
                      <th>{t("PROPERTY.OWNER_LASTNAME")}</th>
                      <th>{t("PROPERTY.ADDRESS")}</th>
                      <th>{t("PROPERTY.CITY")}</th>
                      <th>{t("PROPERTY.OWNER_ZIPCODE")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingDetail || loadingOwners ? (
                      <tr>
                        <td colSpan={6} className="table-empty">
                          {t("COMMON.LOADING")}
                        </td>
                      </tr>
                    ) : filteredOwners.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="table-empty">
                          {t("PROPERTY.NO_OWNERS_LINKED")}
                        </td>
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
      </aside>
    </div>
  );
}