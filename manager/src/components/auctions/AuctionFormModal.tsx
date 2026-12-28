import { useEffect, useState, type FormEvent } from "react";
import { useI18n } from "../../i18n";
import { AUCTION_TYPE_OPTIONS, AUCTION_OBJECT_TYPE_OPTIONS } from "../../types/auction";
import type {
  AuctionCreatePayload,
  AuctionItem,
  AuctionUpdatePayload,
} from "../../types/auction";
import type { LocationItem } from "../../types/location";
import type { OrganizationItem } from "../../types/organization";
import { LocationsMultiSelect } from "../common/LocationsMultiSelect";

interface AuctionFormModalProps {
  isOpen: boolean;
  auction: AuctionItem | null;
  organizations: OrganizationItem[];
  locations: LocationItem[];
  lockedOrganizationId?: number | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (
    payload: AuctionCreatePayload | AuctionUpdatePayload,
    auctionId?: number
  ) => Promise<void>;
}

function toDatetimeLocalInput(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function toIsoStringOrNull(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return parsed.toISOString();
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

export function AuctionFormModal({
  isOpen,
  auction,
  organizations,
  locations,
  lockedOrganizationId = null,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: AuctionFormModalProps) {
  const { t } = useI18n();
  const isEdit = Boolean(auction);
  console.log('lockedOrganizationId',lockedOrganizationId);
  const isOrgLocked = lockedOrganizationId !== null && lockedOrganizationId !== undefined;

  console.log('isOrgLocked',isOrgLocked);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [auctionType, setAuctionType] = useState("");
  const [objectType, setObjectType] = useState("");
  const [excerpt, setExcerpt] = useState("");

  const [preOpeningAt, setPreOpeningAt] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");

  const [activatedTimer, setActivatedTimer] = useState(false);
  const [extensionTime, setExtensionTime] = useState("0");
  const [delay, setDelay] = useState("0");
  const [delayBetweenProperties, setDelayBetweenProperties] = useState("");
  const [depositRequiredToBetOnline, setDepositRequiredToBetOnline] = useState(false);
  const [isStartingAmountAutomatic, setIsStartingAmountAutomatic] = useState(true);

  const [place, setPlace] = useState("");
  const [advancePayment, setAdvancePayment] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateRegion, setStateRegion] = useState("");
  const [zipcode, setZipcode] = useState("");
  const [country, setCountry] = useState("");

  const [selectedLocationIds, setSelectedLocationIds] = useState<number[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  const getOptionLabel = (item: { label: string; labelKey: string }): string => {
    const translated = t(item.labelKey);
    return translated === item.labelKey ? item.label : translated;
  };

  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);

    if (auction) {
      const nextOrg: number | "" = isOrgLocked
        ? (lockedOrganizationId as number)
        : (auction.organization_id ?? "");
      setName(auction.name ?? "");
      setSlug(auction.slug ?? "");
      setOrganizationId(nextOrg);
      setAuctionType(auction.auction_type ?? "");
      setObjectType(AUCTION_OBJECT_TYPE_OPTIONS[0]?.value ?? "");
      setExcerpt(auction.excerpt ?? "");

      setPreOpeningAt(toDatetimeLocalInput(auction.pre_opening_at));
      setStartAt(toDatetimeLocalInput(auction.start_at));
      setEndAt(toDatetimeLocalInput(auction.end_at));

      setActivatedTimer(Boolean(auction.activated_timer));
      setExtensionTime(
        auction.extension_time !== null && auction.extension_time !== undefined
          ? String(auction.extension_time)
          : "0"
      );
      setDelay(String(auction.delay ?? 0));
      setDelayBetweenProperties(
        auction.delay_between_properties !== null &&
          auction.delay_between_properties !== undefined
          ? String(auction.delay_between_properties)
          : ""
      );
      setDepositRequiredToBetOnline(Boolean(auction.deposit_required_to_bet_online));
      setIsStartingAmountAutomatic(
        auction.is_starting_amount_automatic !== undefined
          ? Boolean(auction.is_starting_amount_automatic)
          : true
      );

      setPlace(auction.place ?? "");
      setAdvancePayment(auction.advance_payment ?? "");
      setAddress(auction.address ?? "");
      setCity(auction.city ?? "");
      setStateRegion(auction.state ?? "");
      setZipcode(auction.zipcode ?? "");
      setCountry(auction.country ?? "");
      setSelectedLocationIds(
        filterLocationsByOrg(auction.location_ids ?? [], locations, nextOrg, true)
      );
    } else {
      const nextOrg: number | "" = isOrgLocked ? (lockedOrganizationId as number) : "";
      setName("");
      setSlug("");
      setOrganizationId(nextOrg);
      setAuctionType("");
      setObjectType("");
      setExcerpt("");

      setPreOpeningAt("");
      setStartAt("");
      setEndAt("");

      setActivatedTimer(false);
      setExtensionTime("0");
      setDelay("0");
      setDelayBetweenProperties("");
      setDepositRequiredToBetOnline(false);
      setIsStartingAmountAutomatic(true);

      setPlace("");
      setAdvancePayment("");
      setAddress("");
      setCity("");
      setStateRegion("");
      setZipcode("");
      setCountry("");
      setSelectedLocationIds([]);
    }
  }, [isOpen, auction, isOrgLocked, lockedOrganizationId, locations]);

  function handleOrganizationChange(nextOrg: number | "") {
    if (isOrgLocked) return;
    setOrganizationId(nextOrg);
    setSelectedLocationIds((prev) => filterLocationsByOrg(prev, locations, nextOrg, false));
  }

  if (!isOpen) return null;

  const effectiveOrgId: number | "" = isOrgLocked
    ? (lockedOrganizationId as number)
    : organizationId;

  function validateSchedule(): string | null {
    const startTs = new Date(startAt).getTime();
    const endTs = new Date(endAt).getTime();

    if (Number.isNaN(startTs) || Number.isNaN(endTs)) {
      return t("AUCTION.ERROR_DATES_REQUIRED");
    }

    if (preOpeningAt.trim()) {
      const preOpenTs = new Date(preOpeningAt).getTime();
      if (Number.isNaN(preOpenTs)) {
        return t("AUCTION.ERROR_PRE_OPENING_INVALID");
      }
      if (!(preOpenTs < startTs && startTs < endTs)) {
        return t("AUCTION.ERROR_SCHEDULE_ORDER");
      }
    } else if (!(startTs < endTs)) {
      return t("AUCTION.ERROR_END_BEFORE_START");
    }

    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setValidationError(null);

    if (effectiveOrgId === "") {
      setValidationError(t("AUCTION.ERROR_ORG_REQUIRED"));
      return;
    }

    const scheduleError = validateSchedule();
    if (scheduleError) {
      setValidationError(scheduleError);
      return;
    }

    const parsedExtension =
      extensionTime.trim() === "" ? 0 : Number.parseInt(extensionTime.trim(), 10);
    const parsedDelay = delay.trim() === "" ? 0 : Number.parseInt(delay.trim(), 10);
    const parsedDelayBetweenProps =
      delayBetweenProperties.trim() === ""
        ? null
        : Number.parseInt(delayBetweenProperties.trim(), 10);

    const payload: AuctionCreatePayload | AuctionUpdatePayload = {
      organization_id: Number(effectiveOrgId),
      name: name.trim(),
      slug: slug.trim() || null,
      excerpt: excerpt.trim() || null,
      auction_type: auctionType.trim(),
      object_type: objectType.trim(),

      pre_opening_at: toIsoStringOrNull(preOpeningAt),
      start_at: toIsoStringOrNull(startAt) ?? startAt,
      end_at: toIsoStringOrNull(endAt) ?? endAt,

      activated_timer: activatedTimer,
      extension_time: Number.isNaN(parsedExtension) ? 0 : parsedExtension,
      delay: Number.isNaN(parsedDelay) ? 0 : parsedDelay,
      delay_between_properties:
        parsedDelayBetweenProps !== null && Number.isNaN(parsedDelayBetweenProps)
          ? null
          : parsedDelayBetweenProps,
      deposit_required_to_bet_online: depositRequiredToBetOnline,
      is_starting_amount_automatic: isStartingAmountAutomatic,

      place: place.trim() || null,
      advance_payment: advancePayment.trim() || null,
      address: address.trim() || null,
      city: city.trim() || null,
      state: stateRegion.trim() || null,
      zipcode: zipcode.trim() || null,
      country: country.trim() || null,

      location_ids: selectedLocationIds,
    };

    if (isEdit && auction) {
      await onSubmit(payload, auction.id);
    } else {
      await onSubmit(payload as AuctionCreatePayload);
    }
  }

  const displayedError = validationError || errorMessage;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: "760px" }}>
        <div className="modal-header">
          <h2 className="panel-title">
            {isEdit ? `${t("AUCTION.EDIT")} #${auction?.id}` : t("AUCTION.NEW")}
          </h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {displayedError && <div className="login-error">{displayedError}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className={isOrgLocked ? "form-group" : "form-grid-2"}>
            <div className="form-group">
              <label className="form-label" htmlFor="auc-name">
                {t("AUCTION.NAME")} *
              </label>
              <input
                id="auc-name"
                className="form-input"
                type="text"
                required
                maxLength={191}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            {!isOrgLocked && (
              <div className="form-group">
                <label className="form-label" htmlFor="auc-org">
                  {t("AUCTION.ORGANIZATION")} *
                </label>
                <select
                  id="auc-org"
                  className="form-input"
                  required
                  disabled={submitting}
                  value={effectiveOrgId}
                  onChange={(e) =>
                    handleOrganizationChange(e.target.value ? Number(e.target.value) : "")
                  }
                >
                  <option value="">-- {t("AUCTION.ORGANIZATION")} --</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <LocationsMultiSelect
            locations={locations}
            selectedIds={selectedLocationIds}
            onChange={setSelectedLocationIds}
            organizationId={effectiveOrgId}
            requireOrganization
            disabled={submitting}
          />

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="auc-type">
                {t("AUCTION.AUCTION_TYPE")} *
              </label>
              <select
                id="auc-type"
                className="form-input"
                required
                value={auctionType}
                onChange={(e) => setAuctionType(e.target.value)}
              >
                <option value="">{t("AUCTION.SELECT_AUCTION_TYPE")}</option>
                {AUCTION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {getOptionLabel(opt)}
                  </option>
                ))}
                {auctionType &&
                  !AUCTION_TYPE_OPTIONS.some((opt) => opt.value === auctionType) && (
                    <option value={auctionType}>{auctionType}</option>
                  )}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auc-object-type">
                {t("AUCTION.OBJECT_TYPE")} *
              </label>
              <select
                id="auc-object-type"
                className="form-input"
                required
                value={objectType}
                onChange={(e) => setObjectType(e.target.value)}
              >
                <option value="">{t("AUCTION.SELECT_OBJECT_TYPE")}</option>
                {AUCTION_OBJECT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {getOptionLabel(opt)}
                  </option>
                ))}
                {objectType &&
                  !AUCTION_OBJECT_TYPE_OPTIONS.some((opt) => opt.value === objectType) && (
                    <option value={objectType}>{objectType}</option>
                  )}
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="auc-slug">
                {t("AUCTION.SLUG")}
              </label>
              <input
                id="auc-slug"
                className="form-input"
                type="text"
                maxLength={191}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auc-place">
                {t("AUCTION.PLACE")}
              </label>
              <input
                id="auc-place"
                className="form-input"
                type="text"
                maxLength={191}
                value={place}
                onChange={(e) => setPlace(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="auc-excerpt">
              {t("AUCTION.EXCERPT")}
            </label>
            <textarea
              id="auc-excerpt"
              className="form-input"
              rows={2}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
            />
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
            <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="auc-pre-open">
                  {t("AUCTION.PRE_OPENING")}
                </label>
                <input
                  id="auc-pre-open"
                  className="form-input"
                  type="datetime-local"
                  value={preOpeningAt}
                  onChange={(e) => setPreOpeningAt(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="auc-start">
                  {t("AUCTION.START")} *
                </label>
                <input
                  id="auc-start"
                  className="form-input"
                  type="datetime-local"
                  required
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="auc-end">
                  {t("AUCTION.END")} *
                </label>
                <input
                  id="auc-end"
                  className="form-input"
                  type="datetime-local"
                  required
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="auc-extension">
                {t("AUCTION.EXTENSION_SECONDS")}
              </label>
              <input
                id="auc-extension"
                className="form-input"
                type="number"
                value={extensionTime}
                onChange={(e) => setExtensionTime(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auc-delay">
                {t("AUCTION.DELAY")}
              </label>
              <input
                id="auc-delay"
                className="form-input"
                type="number"
                value={delay}
                onChange={(e) => setDelay(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auc-delay-props">
                {t("AUCTION.DELAY_BETWEEN_PROPERTIES")}
              </label>
              <input
                id="auc-delay-props"
                className="form-input"
                type="number"
                value={delayBetweenProperties}
                onChange={(e) => setDelayBetweenProperties(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="auc-city">
                {t("AUCTION.CITY")}
              </label>
              <input
                id="auc-city"
                className="form-input"
                type="text"
                maxLength={255}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auc-country">
                {t("AUCTION.COUNTRY")}
              </label>
              <input
                id="auc-country"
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
              <label className="form-label" htmlFor="auc-address">
                {t("AUCTION.ADDRESS")}
              </label>
              <input
                id="auc-address"
                className="form-input"
                type="text"
                maxLength={255}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auc-advance">
                {t("AUCTION.ADVANCE_PAYMENT")}
              </label>
              <input
                id="auc-advance"
                className="form-input"
                type="text"
                maxLength={191}
                value={advancePayment}
                onChange={(e) => setAdvancePayment(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={activatedTimer}
                  onChange={(e) => setActivatedTimer(e.target.checked)}
                />
                <span>{t("AUCTION.ACTIVATED_TIMER")}</span>
              </label>
            </div>

            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={depositRequiredToBetOnline}
                  onChange={(e) => setDepositRequiredToBetOnline(e.target.checked)}
                />
                <span>{t("AUCTION.DEPOSIT_REQUIRED_ONLINE")}</span>
              </label>
            </div>

            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={isStartingAmountAutomatic}
                  onChange={(e) => setIsStartingAmountAutomatic(e.target.checked)}
                />
                <span>{t("AUCTION.STARTING_AMOUNT_AUTOMATIC")}</span>
              </label>
            </div>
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