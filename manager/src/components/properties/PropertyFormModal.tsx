import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useI18n } from "../../i18n";
import type { AuctionItem } from "../../types/auction";
import type { ContactItem } from "../../types/contact";
import type { LocationItem } from "../../types/location";
import type { OrganizationItem } from "../../types/organization";
import {
  PROPERTY_ORIGIN_DEFAULT,
  PROPERTY_STATUS_OPTIONS,
  type BatchNumberEntry,
  type PropertyCreatePayload,
  type PropertyItem,
  type PropertyUpdatePayload,
  type RegistrationDivisionOption,
} from "../../types/property";
import { LocationsMultiSelect } from "../common/LocationsMultiSelect";

interface PropertyFormModalProps {
  isOpen: boolean;
  property: PropertyItem | null;
  organizations: OrganizationItem[];
  auctions: AuctionItem[];
  locations: LocationItem[];
  contacts: ContactItem[];
  registrationDivisions: RegistrationDivisionOption[];
  lockedOrganizationId?: number | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (
    payload: PropertyCreatePayload | PropertyUpdatePayload,
    propertyId?: number
  ) => Promise<void>;
}

export function formatContactLabel(contact: ContactItem): string {
  const company = (contact.company_name ?? "").trim();
  if (company) return company;
  const fullName = [contact.firstname, contact.lastname]
    .map((p) => (p ?? "").trim())
    .filter(Boolean)
    .join(" ");
  return fullName || contact.email || `Contact #${contact.id}`;
}

function parseOptionalDecimal(raw: string): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (!trimmed) return null;
  const parsed = Number.parseFloat(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

function parseDecimalOrDefault(raw: string, fallback: number): number {
  const parsed = parseOptionalDecimal(raw);
  return parsed === null ? fallback : parsed;
}

function filterLocationsByOrg(
  locationIds: number[],
  locations: LocationItem[],
  orgId: number | "" | null | undefined,
  keepUnknownWhenEdit = false
): number[] {
  if (orgId === "" || orgId === null || orgId === undefined) return [];
  const targetOrgId = Number(orgId);
  return locationIds.filter((id) => {
    const found = locations.find((l) => Number(l.id) === Number(id));
    if (!found) return keepUnknownWhenEdit;
    return Number(found.organization_id) === targetOrgId;
  });
}

export function PropertyFormModal({
  isOpen,
  property,
  organizations,
  auctions,
  locations,
  contacts,
  registrationDivisions,
  lockedOrganizationId = null,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: PropertyFormModalProps) {
  const { t } = useI18n();
  const isEdit = Boolean(property);
  const isOrgLocked = lockedOrganizationId !== null && lockedOrganizationId !== undefined;

  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [auctionId, setAuctionId] = useState<number | "">("");
  const [registrationDivisionId, setRegistrationDivisionId] = useState<number | "">("");

  const [propertyNumber, setPropertyNumber] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [slug, setSlug] = useState("");
  const [statusValue, setStatusValue] = useState("PENDING");
  const [origin, setOrigin] = useState(PROPERTY_ORIGIN_DEFAULT);

  const [designationFr, setDesignationFr] = useState("");
  const [designationEn, setDesignationEn] = useState("");
  const [batchRows, setBatchRows] = useState<string[]>([""]);

  const [selectedLocationIds, setSelectedLocationIds] = useState<number[]>([]);
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [contactSearch, setContactSearch] = useState("");

  const [taxable, setTaxable] = useState(false);
  const [active, setActive] = useState(true);
  const [mrcFees, setMrcFees] = useState("0.00");
  const [isMrcFeesAutomatic, setIsMrcFeesAutomatic] = useState(false);
  const [owedTaxesSchoolBoard, setOwedTaxesSchoolBoard] = useState("1.00");
  const [owedTaxesMunicipality, setOwedTaxesMunicipality] = useState("1.00");
  const [bidStartingAmount, setBidStartingAmount] = useState("");
  const [isStartingAmountAutomatic, setIsStartingAmountAutomatic] = useState(false);
  const [acquisitionNumber, setAcquisitionNumber] = useState("123");
  const [acquisitionMethod, setAcquisitionMethod] = useState("Sale");

  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);

    if (property) {
      const nextOrg: number | "" = isOrgLocked
        ? (lockedOrganizationId as number)
        : (property.organization_id ?? "");
      setOrganizationId(nextOrg);
      setAuctionId(property.auction_id ?? "");
      setRegistrationDivisionId(property.registration_division_id ?? "");

      setPropertyNumber(property.property_number ?? "");
      setRegistrationNumber(property.registration_number ?? "");
      setPropertyType(property.property_type ?? "");
      setSlug(property.slug ?? "");
      setStatusValue(property.status || "PENDING");
      setOrigin(property.origin || PROPERTY_ORIGIN_DEFAULT);

      setDesignationFr(property.designation_translate?.fr ?? "");
      setDesignationEn(property.designation_translate?.en ?? "");

      const existingBatches = Array.isArray(property.batch_numbers)
        ? property.batch_numbers
            .map((b) =>
              typeof b === "object" && b && "value" in b ? String(b.value ?? "") : ""
            )
            .filter((v) => v.length > 0)
        : [];
      setBatchRows(existingBatches.length > 0 ? existingBatches : [""]);

      setSelectedLocationIds(
        filterLocationsByOrg(
          (property.location_ids ?? []).map((id) => Number(id)),
          locations,
          nextOrg,
          true
        )
      );
      setSelectedContactIds((property.contact_ids ?? []).map((id) => Number(id)));

      setTaxable(Boolean(property.taxable));
      setActive(property.active !== undefined ? Boolean(property.active) : true);
      setMrcFees(
        property.mrc_fees !== null && property.mrc_fees !== undefined
          ? String(property.mrc_fees)
          : "0.00"
      );
      setIsMrcFeesAutomatic(Boolean(property.is_mrc_fees_automatic));
      setOwedTaxesSchoolBoard(
        property.owed_taxes_school_board !== null &&
          property.owed_taxes_school_board !== undefined
          ? String(property.owed_taxes_school_board)
          : "1.00"
      );
      setOwedTaxesMunicipality(
        property.owed_taxes_municipality !== null &&
          property.owed_taxes_municipality !== undefined
          ? String(property.owed_taxes_municipality)
          : "1.00"
      );
      setBidStartingAmount(
        property.bid_starting_amount !== null && property.bid_starting_amount !== undefined
          ? String(property.bid_starting_amount)
          : ""
      );
      setIsStartingAmountAutomatic(Boolean(property.is_starting_amount_automatic));
      setAcquisitionNumber(property.acquisition_number ?? "123");
      setAcquisitionMethod(property.acquisition_method ?? "Sale");

      setCity(property.city ?? "");
      setAddress(property.address ?? "");
      setExcerpt(property.excerpt ?? "");
    } else {
      const nextOrg: number | "" = isOrgLocked ? (lockedOrganizationId as number) : "";
      setOrganizationId(nextOrg);
      setAuctionId("");
      setRegistrationDivisionId("");

      setPropertyNumber("");
      setRegistrationNumber("");
      setPropertyType("");
      setSlug("");
      setStatusValue("PENDING");
      setOrigin(PROPERTY_ORIGIN_DEFAULT);

      setDesignationFr("");
      setDesignationEn("");
      setBatchRows([""]);

      setSelectedLocationIds([]);
      setSelectedContactIds([]);

      setTaxable(false);
      setActive(true);
      setMrcFees("0.00");
      setIsMrcFeesAutomatic(false);
      setOwedTaxesSchoolBoard("1.00");
      setOwedTaxesMunicipality("1.00");
      setBidStartingAmount("");
      setIsStartingAmountAutomatic(false);
      setAcquisitionNumber("123");
      setAcquisitionMethod("Sale");

      setCity("");
      setAddress("");
      setExcerpt("");
    }
    setContactSearch("");
  }, [isOpen, property, isOrgLocked, lockedOrganizationId, locations]);

  const effectiveOrgId: number | "" = isOrgLocked
    ? (lockedOrganizationId as number)
    : organizationId;

  const filteredAuctions = useMemo(() => {
    if (effectiveOrgId === "") return [];
    return auctions.filter((a) => Number(a.organization_id) === Number(effectiveOrgId));
  }, [auctions, effectiveOrgId]);

  const effectiveLocationOrgId: number | "" = useMemo(() => {
    if (isOrgLocked) return lockedOrganizationId as number;
    if (auctionId !== "") {
      const foundAuction = auctions.find((a) => Number(a.id) === Number(auctionId));
      if (foundAuction) return foundAuction.organization_id;
    }
    return effectiveOrgId;
  }, [isOrgLocked, lockedOrganizationId, auctionId, auctions, effectiveOrgId]);

  const availableContacts = useMemo(() => {
    if (effectiveOrgId === "") return [];
    const selectedSet = new Set(selectedContactIds.map((id) => Number(id)));

    const byOrg = contacts.filter(
      (c) =>
        Number(c.organization_id) === Number(effectiveOrgId) ||
        selectedSet.has(Number(c.id))
    );

    const existingIds = new Set(byOrg.map((c) => Number(c.id)));
    const fallbackSelectedContacts: ContactItem[] = Array.from(selectedSet)
      .filter((id) => !existingIds.has(id))
      .map(
        (id) =>
          ({
            id,
            organization_id: Number(effectiveOrgId),
            firstname: "",
            lastname: "",
            company_name: "",
          }) as ContactItem
      );

    const merged = [...fallbackSelectedContacts, ...byOrg];
    const q = contactSearch.trim().toLowerCase();
    const filtered = !q
      ? merged
      : merged.filter((c) => formatContactLabel(c).toLowerCase().includes(q));

    return [...filtered].sort((a, b) => {
      const aSelected = selectedSet.has(Number(a.id)) ? 0 : 1;
      const bSelected = selectedSet.has(Number(b.id)) ? 0 : 1;
      return aSelected - bSelected;
    });
  }, [contacts, effectiveOrgId, contactSearch, selectedContactIds]);

  function handleOrganizationChange(nextOrg: number | "") {
    if (isOrgLocked) return;
    setOrganizationId(nextOrg);
    setSelectedContactIds([]);

    if (nextOrg === "") {
      setAuctionId("");
      setSelectedLocationIds([]);
      return;
    }

    setAuctionId((prevAuctionId) => {
      if (prevAuctionId === "") return "";
      const found = auctions.find((a) => Number(a.id) === Number(prevAuctionId));
      return found && Number(found.organization_id) === Number(nextOrg)
        ? prevAuctionId
        : "";
    });

    setSelectedLocationIds((prev) => filterLocationsByOrg(prev, locations, nextOrg, false));
  }

  function handleAuctionChange(nextAuctionId: number | "") {
    setAuctionId(nextAuctionId);
    if (nextAuctionId === "") return;

    const foundAuction = auctions.find((a) => Number(a.id) === Number(nextAuctionId));
    if (!foundAuction) return;

    if (!isOrgLocked && organizationId === "") {
      setOrganizationId(foundAuction.organization_id);
    }

    const filterOrgId = isOrgLocked
      ? (lockedOrganizationId as number)
      : foundAuction.organization_id;
    setSelectedLocationIds((prev) => filterLocationsByOrg(prev, locations, filterOrgId, false));
  }

  function toggleContact(contactId: number) {
    if (submitting) return;
    const numericId = Number(contactId);
    if (selectedContactIds.includes(numericId)) {
      setSelectedContactIds(selectedContactIds.filter((id) => id !== numericId));
    } else {
      setSelectedContactIds([...selectedContactIds, numericId]);
    }
  }

  function updateBatchRow(index: number, value: string) {
    setBatchRows((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  }

  function addBatchRow() {
    setBatchRows((prev) => [...prev, ""]);
  }

  function removeBatchRow(index: number) {
    setBatchRows((prev) => {
      if (prev.length === 1) return [""];
      return prev.filter((_, idx) => idx !== index);
    });
  }

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setValidationError(null);

    if (effectiveOrgId === "") {
      setValidationError(t("PROPERTY.REQUIRED_ORG"));
      return;
    }

    if (!registrationNumber.trim()) {
      setValidationError(t("PROPERTY.REQUIRED_REGISTRATION_NUMBER"));
      return;
    }

    if (!propertyType.trim()) {
      setValidationError(t("PROPERTY.REQUIRED_PROPERTY_TYPE"));
      return;
    }

    const cleanedBatches: BatchNumberEntry[] = batchRows
      .map((v) => v.trim())
      .filter((v) => v.length > 0)
      .map((value) => ({ value }));

    const designationPayload = {
      en: designationEn.trim(),
      fr: designationFr.trim(),
    };

    const payload: PropertyCreatePayload | PropertyUpdatePayload = {
      organization_id: Number(effectiveOrgId),
      auction_id: auctionId === "" ? null : Number(auctionId),
      registration_division_id:
        registrationDivisionId === "" ? null : Number(registrationDivisionId),

      property_number: propertyNumber.trim() || undefined,
      registration_number: registrationNumber.trim(),
      property_type: propertyType.trim(),
      slug: slug.trim() || null,
      status: statusValue,
      origin: PROPERTY_ORIGIN_DEFAULT,

      designation_translate: designationPayload,
      batch_numbers: cleanedBatches,

      taxable,
      active,
      mrc_fees: parseDecimalOrDefault(mrcFees, 0),
      is_mrc_fees_automatic: isMrcFeesAutomatic,
      owed_taxes_school_board: parseDecimalOrDefault(owedTaxesSchoolBoard, 1),
      owed_taxes_municipality: parseDecimalOrDefault(owedTaxesMunicipality, 1),
      bid_starting_amount: parseOptionalDecimal(bidStartingAmount),
      is_starting_amount_automatic: isStartingAmountAutomatic,
      acquisition_number: acquisitionNumber.trim() || "123",
      acquisition_method: acquisitionMethod.trim() || "Sale",

      city: city.trim() || null,
      address: address.trim() || null,
      excerpt: excerpt.trim() || null,

      location_ids: selectedLocationIds,
      contact_ids: selectedContactIds,
    };

    if (isEdit && property) {
      await onSubmit(payload, property.id);
    } else {
      await onSubmit(payload as PropertyCreatePayload);
    }
  }

  const displayedError = validationError || errorMessage;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: "820px" }}>
        <div className="modal-header">
          <h2 className="panel-title">
            {isEdit
              ? `${t("PROPERTY.EDIT")} #${property?.id}`
              : t("PROPERTY.NEW")}
          </h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {displayedError && <div className="login-error">{displayedError}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          <div
            className="form-grid-2"
            style={{ gridTemplateColumns: isOrgLocked ? "repeat(2, 1fr)" : "repeat(3, 1fr)" }}
          >
            {!isOrgLocked && (
              <div className="form-group">
                <label className="form-label" htmlFor="prop-org">
                  {t("PROPERTY.ORGANIZATION")} *
                </label>
                <select
                  id="prop-org"
                  className="form-input"
                  required
                  value={effectiveOrgId}
                  onChange={(e) =>
                    handleOrganizationChange(e.target.value ? Number(e.target.value) : "")
                  }
                >
                  <option value="">{t("PROPERTY.SELECT_ORG_OPTION")}</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="prop-auction">
                {t("PROPERTY.AUCTION")}
              </label>
              <select
                id="prop-auction"
                className="form-input"
                disabled={effectiveOrgId === "" || submitting}
                value={auctionId}
                onChange={(e) =>
                  handleAuctionChange(e.target.value ? Number(e.target.value) : "")
                }
              >
                <option value="">
                  {effectiveOrgId === ""
                    ? t("PROPERTY.SELECT_ORG_FIRST")
                    : t("PROPERTY.SELECT_AUCTION")}
                </option>
                {filteredAuctions.map((auc) => (
                  <option key={auc.id} value={auc.id}>
                    {auc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-reg-div">
                {t("PROPERTY.REGISTRATION_DIVISION")}
              </label>
              <select
                id="prop-reg-div"
                className="form-input"
                value={registrationDivisionId}
                onChange={(e) =>
                  setRegistrationDivisionId(e.target.value ? Number(e.target.value) : "")
                }
              >
                <option value="">{t("PROPERTY.SELECT_PLACEHOLDER")}</option>
                {registrationDivisions.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <LocationsMultiSelect
            locations={locations}
            selectedIds={selectedLocationIds}
            onChange={setSelectedLocationIds}
            organizationId={effectiveLocationOrgId}
            requireOrganization
            label={
              auctionId !== ""
                ? t("PROPERTY.ALLOWED_LOCATIONS_BY_AUCTION")
                : t("PROPERTY.ALLOWED_LOCATIONS")
            }
            disabled={submitting}
          />

          <div className="form-group">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "0.35rem",
              }}
            >
              <label className="form-label" style={{ margin: 0 }}>
                {t("PROPERTY.CONTACTS_OWNERS")} (
                {t("PROPERTY.SELECTED_COUNT", { count: selectedContactIds.length })})
              </label>
              {selectedContactIds.length > 0 && !submitting && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: "0.2rem 0.55rem", fontSize: "0.75rem" }}
                  onClick={() => setSelectedContactIds([])}
                >
                  {t("PROPERTY.RESET")}
                </button>
              )}
            </div>

            {effectiveOrgId === "" ? (
              <div
                style={{
                  padding: "0.75rem",
                  borderRadius: "0.5rem",
                  border: "1px dashed #cbd5e1",
                  backgroundColor: "#f8fafc",
                  color: "#64748b",
                  fontSize: "0.85rem",
                }}
              >
                {t("PROPERTY.SELECT_ORG_FOR_CONTACTS")}
              </div>
            ) : (
              <>
                <input
                  type="text"
                  className="form-input"
                  style={{ marginBottom: "0.5rem" }}
                  placeholder={t("PROPERTY.FILTER_CONTACTS_PLACEHOLDER")}
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  disabled={submitting}
                />
                <div
                  style={{
                    maxHeight: "145px",
                    overflowY: "auto",
                    border: "1px solid #cbd5e1",
                    borderRadius: "0.5rem",
                    padding: "0.5rem 0.75rem",
                    backgroundColor: "#f8fafc",
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
                    gap: "0.4rem",
                  }}
                >
                  {availableContacts.length === 0 ? (
                    <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
                      {t("PROPERTY.NO_CONTACTS_FOR_ORG")}
                    </span>
                  ) : (
                    availableContacts.map((cnt) => (
                      <label
                        key={cnt.id}
                        className="check-label"
                        style={{ fontSize: "0.85rem", margin: 0 }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedContactIds.includes(Number(cnt.id))}
                          disabled={submitting}
                          onChange={() => toggleContact(cnt.id)}
                        />
                        <span>{formatContactLabel(cnt)}</span>
                      </label>
                    ))
                  )}
                </div>
              </>
            )}
          </div>

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="prop-number">
                {t("PROPERTY.PROPERTY_NUMBER")}
              </label>
              <input
                id="prop-number"
                className="form-input"
                type="text"
                maxLength={191}
                value={propertyNumber}
                onChange={(e) => setPropertyNumber(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-status">
                {t("PROPERTY.STATUS")} *
              </label>
              <select
                id="prop-status"
                className="form-input"
                value={statusValue}
                onChange={(e) => setStatusValue(e.target.value)}
              >
                {PROPERTY_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(`PROPERTY.STATUS_LABELS.${opt.value}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-origin">
                {t("PROPERTY.ORIGIN")}
              </label>
              <input
                id="prop-origin"
                className="form-input"
                type="text"
                readOnly
                value={origin}
              />
            </div>
          </div>

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="prop-reg-number">
                {t("PROPERTY.REGISTRATION_NUMBER")} *
              </label>
              <input
                id="prop-reg-number"
                className="form-input"
                type="text"
                required
                maxLength={191}
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-type">
                {t("PROPERTY.PROPERTY_TYPE")} *
              </label>
              <input
                id="prop-type"
                className="form-input"
                type="text"
                required
                maxLength={191}
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-slug">
                {t("PROPERTY.SLUG")}
              </label>
              <input
                id="prop-slug"
                className="form-input"
                type="text"
                maxLength={191}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
          </div>

          <div
            style={{
              padding: "0.75rem",
              borderRadius: "0.5rem",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              marginBottom: "0.75rem",
            }}
          >
            <div style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.5rem" }}>
              {t("PROPERTY.TRANSLATED_DESIGNATION")}
            </div>
            <div className="form-grid-2">
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="prop-desig-fr">
                  {t("PROPERTY.FRENCH")}
                </label>
                <textarea
                  id="prop-desig-fr"
                  className="form-input"
                  rows={2}
                  value={designationFr}
                  onChange={(e) => setDesignationFr(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="prop-desig-en">
                  {t("PROPERTY.ENGLISH")}
                </label>
                <textarea
                  id="prop-desig-en"
                  className="form-input"
                  rows={2}
                  value={designationEn}
                  onChange={(e) => setDesignationEn(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div
            style={{
              padding: "0.75rem",
              borderRadius: "0.5rem",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              marginBottom: "0.75rem",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "0.5rem",
              }}
            >
              <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                {t("PROPERTY.BATCH_NUMBERS")}
              </span>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: "0.2rem 0.55rem", fontSize: "0.75rem" }}
                onClick={addBatchRow}
              >
                {t("PROPERTY.ADD_BATCH")}
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              {batchRows.map((val, idx) => (
                <div key={idx} style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder={t("PROPERTY.BATCH_PLACEHOLDER")}
                    value={val}
                    onChange={(e) => updateBatchRow(idx, e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => removeBatchRow(idx)}
                  >
                    {t("PROPERTY.REMOVE_BATCH")}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="prop-mrc-fees">
                {t("PROPERTY.MRC_FEES")}
              </label>
              <input
                id="prop-mrc-fees"
                className="form-input"
                type="text"
                value={mrcFees}
                onChange={(e) => setMrcFees(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-tax-school">
                {t("PROPERTY.SCHOOL_TAX")}
              </label>
              <input
                id="prop-tax-school"
                className="form-input"
                type="text"
                value={owedTaxesSchoolBoard}
                onChange={(e) => setOwedTaxesSchoolBoard(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-tax-muni">
                {t("PROPERTY.MUNICIPAL_TAX")}
              </label>
              <input
                id="prop-tax-muni"
                className="form-input"
                type="text"
                value={owedTaxesMunicipality}
                onChange={(e) => setOwedTaxesMunicipality(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="prop-bid-start">
                {t("PROPERTY.INITIAL_BID")}
              </label>
              <input
                id="prop-bid-start"
                className="form-input"
                type="text"
                placeholder="NULL"
                value={bidStartingAmount}
                onChange={(e) => setBidStartingAmount(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-acq-num">
                {t("PROPERTY.ACQUISITION_NUMBER")}
              </label>
              <input
                id="prop-acq-num"
                className="form-input"
                type="text"
                value={acquisitionNumber}
                onChange={(e) => setAcquisitionNumber(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-acq-method">
                {t("PROPERTY.ACQUISITION_METHOD")}
              </label>
              <input
                id="prop-acq-method"
                className="form-input"
                type="text"
                value={acquisitionMethod}
                onChange={(e) => setAcquisitionMethod(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="prop-city">
                {t("PROPERTY.CITY")}
              </label>
              <input
                id="prop-city"
                className="form-input"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prop-address">
                {t("PROPERTY.ADDRESS")}
              </label>
              <input
                id="prop-address"
                className="form-input"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                />
                <span>{t("PROPERTY.ACTIVE")}</span>
              </label>
            </div>

            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={taxable}
                  onChange={(e) => setTaxable(e.target.checked)}
                />
                <span>{t("PROPERTY.TAXABLE")}</span>
              </label>
            </div>

            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={isMrcFeesAutomatic}
                  onChange={(e) => setIsMrcFeesAutomatic(e.target.checked)}
                />
                <span>{t("PROPERTY.MRC_FEES_AUTO")}</span>
              </label>
            </div>

            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={isStartingAmountAutomatic}
                  onChange={(e) => setIsStartingAmountAutomatic(e.target.checked)}
                />
                <span>{t("PROPERTY.INITIAL_BID_AUTO")}</span>
              </label>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="prop-excerpt">
              {t("PROPERTY.EXCERPT")}
            </label>
            <textarea
              id="prop-excerpt"
              className="form-input"
              rows={2}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
              {t("COMMON.CANCEL")}
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? t("COMMON.LOADING") : isEdit ? t("COMMON.UPDATE") : t("COMMON.CREATE")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}