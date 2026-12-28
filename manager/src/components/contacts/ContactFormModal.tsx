import { useEffect, useState, type FormEvent } from "react";
import { useI18n } from "../../i18n";
import type {
  ContactCreatePayload,
  ContactItem,
  ContactUpdatePayload,
} from "../../types/contact";
import type { LocationItem } from "../../types/location";
import type { OrganizationItem } from "../../types/organization";
import { LocationsMultiSelect } from "../common/LocationsMultiSelect";

interface ContactFormModalProps {
  isOpen: boolean;
  contact: ContactItem | null;
  organizations: OrganizationItem[];
  locations: LocationItem[];
  lockedOrganizationId?: number | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (
    payload: ContactCreatePayload | ContactUpdatePayload,
    contactId?: number,
    allowDuplicate?: boolean
  ) => Promise<void>;
}

function parseOptionalPositiveInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isNaN(parsed) ? null : parsed;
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

export function ContactFormModal({
  isOpen,
  contact,
  organizations,
  locations,
  lockedOrganizationId = null,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: ContactFormModalProps) {
  const { t } = useI18n();
  const isEdit = Boolean(contact);
  const isOrgLocked = lockedOrganizationId !== null && lockedOrganizationId !== undefined;

  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [companyName, setCompanyName] = useState("");
  const [title, setTitle] = useState("");
  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneExtension, setPhoneExtension] = useState("");
  const [phoneType, setPhoneType] = useState("");
  const [birthday, setBirthday] = useState("");

  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateRegion, setStateRegion] = useState("");
  const [zipcode, setZipcode] = useState("");
  const [country, setCountry] = useState("");

  const [labelId, setLabelId] = useState("");
  const [constitutiveLawId, setConstitutiveLawId] = useState("");
  const [uncollectedTaxes, setUncollectedTaxes] = useState(false);
  const [excerpt, setExcerpt] = useState("");

  const [selectedLocationIds, setSelectedLocationIds] = useState<number[]>([]);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);
    setAllowDuplicate(false);

    if (contact) {
      const nextOrg: number | "" = isOrgLocked
        ? (lockedOrganizationId as number)
        : (contact.organization_id ?? "");
      setOrganizationId(nextOrg);
      setCompanyName(contact.company_name ?? "");
      setTitle(contact.title ?? "");
      setFirstname(contact.firstname ?? "");
      setLastname(contact.lastname ?? "");
      setEmail(contact.email ?? "");
      setPhone(contact.phone ?? "");
      setPhoneExtension(contact.phone_extension ?? "");
      setPhoneType(contact.phone_type ?? "");
      setBirthday(contact.birthday ? contact.birthday.slice(0, 10) : "");

      setAddress(contact.address ?? "");
      setCity(contact.city ?? "");
      setStateRegion(contact.state ?? "");
      setZipcode(contact.zipcode ?? "");
      setCountry(contact.country ?? "");

      setLabelId(
        contact.label_id !== null && contact.label_id !== undefined
          ? String(contact.label_id)
          : ""
      );
      setConstitutiveLawId(
        contact.constitutive_law_id !== null && contact.constitutive_law_id !== undefined
          ? String(contact.constitutive_law_id)
          : ""
      );
      setUncollectedTaxes(Boolean(contact.uncollected_taxes));
      setExcerpt(contact.excerpt ?? "");
      setSelectedLocationIds(
        filterLocationsByOrg(contact.location_ids ?? [], locations, nextOrg, true)
      );
    } else {
      const nextOrg: number | "" = isOrgLocked ? (lockedOrganizationId as number) : "";
      setOrganizationId(nextOrg);
      setCompanyName("");
      setTitle("");
      setFirstname("");
      setLastname("");
      setEmail("");
      setPhone("");
      setPhoneExtension("");
      setPhoneType("");
      setBirthday("");

      setAddress("");
      setCity("");
      setStateRegion("");
      setZipcode("");
      setCountry("");

      setLabelId("");
      setConstitutiveLawId("");
      setUncollectedTaxes(false);
      setExcerpt("");
      setSelectedLocationIds([]);
    }
  }, [isOpen, contact, isOrgLocked, lockedOrganizationId, locations]);

  function handleOrganizationChange(nextOrg: number | "") {
    if (isOrgLocked) return;
    setOrganizationId(nextOrg);
    setSelectedLocationIds((prev) => filterLocationsByOrg(prev, locations, nextOrg, false));
  }

  if (!isOpen) return null;

  const effectiveOrgId: number | "" = isOrgLocked
    ? (lockedOrganizationId as number)
    : organizationId;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setValidationError(null);

    if (effectiveOrgId === "") {
      setValidationError(t("CONTACT.ERROR_ORG_REQUIRED"));
      return;
    }

    const payload: ContactCreatePayload | ContactUpdatePayload = {
      organization_id: Number(effectiveOrgId),
      company_name: companyName.trim() || null,
      title: title.trim() || null,
      firstname: firstname.trim() || null,
      lastname: lastname.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      phone_extension: phoneExtension.trim() || null,
      phone_type: phoneType.trim() || null,
      birthday: birthday.trim() || null,

      address: address.trim() || null,
      city: city.trim() || null,
      state: stateRegion.trim() || null,
      zipcode: zipcode.trim() || null,
      country: country.trim() || null,

      label_id: parseOptionalPositiveInt(labelId),
      constitutive_law_id: parseOptionalPositiveInt(constitutiveLawId),
      uncollected_taxes: uncollectedTaxes,
      excerpt: excerpt.trim() || null,

      location_ids: selectedLocationIds,
    };

    if (isEdit && contact) {
      await onSubmit(payload, contact.id);
    } else {
      await onSubmit(payload as ContactCreatePayload, undefined, allowDuplicate);
    }
  }

  const displayedError = validationError || errorMessage;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: "760px" }}>
        <div className="modal-header">
          <h2 className="panel-title">
            {isEdit ? `${t("CONTACT.EDIT")} #${contact?.id}` : t("CONTACT.NEW")}
          </h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {displayedError && <div className="login-error">{displayedError}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className={isOrgLocked ? "form-group" : "form-grid-2"}>
            {!isOrgLocked && (
              <div className="form-group">
                <label className="form-label" htmlFor="cnt-org">
                  {t("CONTACT.ORGANIZATION")} *
                </label>
                <select
                  id="cnt-org"
                  className="form-input"
                  required
                  disabled={submitting}
                  value={effectiveOrgId}
                  onChange={(e) =>
                    handleOrganizationChange(e.target.value ? Number(e.target.value) : "")
                  }
                >
                  <option value="">-- {t("CONTACT.ORGANIZATION")} --</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-company">
                {t("CONTACT.COMPANY")}
              </label>
              <input
                id="cnt-company"
                className="form-input"
                type="text"
                maxLength={191}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>
          </div>

          <LocationsMultiSelect
            locations={locations}
            selectedIds={selectedLocationIds}
            onChange={setSelectedLocationIds}
            organizationId={effectiveOrgId}
            requireOrganization
            disabled={submitting}
          />

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="cnt-title">
                {t("CONTACT.TITLE_CIVILITY")}
              </label>
              <input
                id="cnt-title"
                className="form-input"
                type="text"
                maxLength={191}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-firstname">
                {t("CONTACT.FIRSTNAME")}
              </label>
              <input
                id="cnt-firstname"
                className="form-input"
                type="text"
                maxLength={255}
                value={firstname}
                onChange={(e) => setFirstname(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-lastname">
                {t("CONTACT.LASTNAME")}
              </label>
              <input
                id="cnt-lastname"
                className="form-input"
                type="text"
                maxLength={255}
                value={lastname}
                onChange={(e) => setLastname(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="cnt-email">
                {t("CONTACT.COURRIEL")}
              </label>
              <input
                id="cnt-email"
                className="form-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-phone">
                {t("CONTACT.PHONE")}
              </label>
              <input
                id="cnt-phone"
                className="form-input"
                type="text"
                maxLength={255}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-birthday">
                {t("CONTACT.BIRTHDAY")}
              </label>
              <input
                id="cnt-birthday"
                className="form-input"
                type="date"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="cnt-phone-type">
                {t("CONTACT.PHONE_TYPE")}
              </label>
              <input
                id="cnt-phone-type"
                className="form-input"
                type="text"
                maxLength={255}
                value={phoneType}
                onChange={(e) => setPhoneType(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-phone-ext">
                {t("CONTACT.PHONE_EXTENSION")}
              </label>
              <input
                id="cnt-phone-ext"
                className="form-input"
                type="text"
                maxLength={255}
                value={phoneExtension}
                onChange={(e) => setPhoneExtension(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="cnt-address">
                {t("CONTACT.ADDRESS")}
              </label>
              <input
                id="cnt-address"
                className="form-input"
                type="text"
                maxLength={255}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-city">
                {t("CONTACT.CITY")}
              </label>
              <input
                id="cnt-city"
                className="form-input"
                type="text"
                maxLength={255}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="cnt-state">
                {t("CONTACT.STATE_PROVINCE")}
              </label>
              <input
                id="cnt-state"
                className="form-input"
                type="text"
                maxLength={255}
                value={stateRegion}
                onChange={(e) => setStateRegion(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-zipcode">
                {t("CONTACT.ZIPCODE")}
              </label>
              <input
                id="cnt-zipcode"
                className="form-input"
                type="text"
                maxLength={255}
                value={zipcode}
                onChange={(e) => setZipcode(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-country">
                {t("CONTACT.COUNTRY")}
              </label>
              <input
                id="cnt-country"
                className="form-input"
                type="text"
                maxLength={255}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="cnt-label-id">
                {t("CONTACT.LABEL_ID")}
              </label>
              <input
                id="cnt-label-id"
                className="form-input"
                type="number"
                min={1}
                value={labelId}
                onChange={(e) => setLabelId(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cnt-law-id">
                {t("CONTACT.CONSTITUTIVE_LAW_ID")}
              </label>
              <input
                id="cnt-law-id"
                className="form-input"
                type="number"
                min={1}
                value={constitutiveLawId}
                onChange={(e) => setConstitutiveLawId(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cnt-excerpt">
              {t("CONTACT.EXCERPT_NOTES")}
            </label>
            <textarea
              id="cnt-excerpt"
              className="form-input"
              rows={2}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={uncollectedTaxes}
                  onChange={(e) => setUncollectedTaxes(e.target.checked)}
                />
                <span>{t("CONTACT.UNCOLLECTED_TAXES")}</span>
              </label>
            </div>

            {!isEdit && (
              <div className="form-group">
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                  />
                  <span>{t("CONTACT.ALLOW_DUPLICATE")}</span>
                </label>
              </div>
            )}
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