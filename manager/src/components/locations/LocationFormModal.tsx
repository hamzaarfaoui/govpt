import { useEffect, useState, type FormEvent } from "react";
import { useI18n } from "../../i18n";
import type {
  LocationCreatePayload,
  LocationItem,
  LocationUpdatePayload,
} from "../../types/location";
import type { OrganizationItem } from "../../types/organization";

interface LocationFormModalProps {
  isOpen: boolean;
  location: LocationItem | null;
  organizations: OrganizationItem[];
  lockedOrganizationId?: number | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (
    payload: LocationCreatePayload | LocationUpdatePayload,
    locationId?: number
  ) => Promise<void>;
}

export function LocationFormModal({
  isOpen,
  location,
  organizations,
  lockedOrganizationId = null,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: LocationFormModalProps) {
  const { t } = useI18n();
  const isEdit = Boolean(location);
  const isOrgLocked = lockedOrganizationId !== null && lockedOrganizationId !== undefined;

  const [name, setName] = useState("");
  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [locationCode, setLocationCode] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [isMunicipal, setIsMunicipal] = useState(false);
  const [unorganizedTerritory, setUnorganizedTerritory] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);
    if (location) {
      const nextOrg: number | "" = isOrgLocked
        ? (lockedOrganizationId as number)
        : (location.organization_id ?? "");
      setName(location.name ?? "");
      setOrganizationId(nextOrg);
      setLocationCode(location.location_code ?? "");
      setExcerpt(location.excerpt ?? "");
      setIsMunicipal(Boolean(location.is_municipal));
      setUnorganizedTerritory(Boolean(location.unorganized_territory));
    } else {
      const nextOrg: number | "" = isOrgLocked
        ? (lockedOrganizationId as number)
        : (organizations[0]?.id ?? "");
      setName("");
      setOrganizationId(nextOrg);
      setLocationCode("");
      setExcerpt("");
      setIsMunicipal(false);
      setUnorganizedTerritory(false);
    }
  }, [isOpen, location, organizations, isOrgLocked, lockedOrganizationId]);

  if (!isOpen) return null;

  const effectiveOrgId: number | "" = isOrgLocked
    ? (lockedOrganizationId as number)
    : organizationId;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setValidationError(null);

    if (effectiveOrgId === "") {
      setValidationError(t("LOCATION.ERROR_ORG_REQUIRED"));
      return;
    }

    const payload: LocationCreatePayload | LocationUpdatePayload = {
      name: name.trim(),
      organization_id: Number(effectiveOrgId),
      location_code: locationCode.trim() || null,
      excerpt: excerpt.trim() || null,
      is_municipal: isMunicipal,
      unorganized_territory: unorganizedTerritory,
    };

    if (isEdit && location) {
      await onSubmit(payload, location.id);
    } else {
      await onSubmit(payload as LocationCreatePayload);
    }
  }

  const displayedError = validationError || errorMessage;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="panel-title">
            {isEdit ? `${t("LOCATION.EDIT")} #${location?.id}` : t("LOCATION.NEW")}
          </h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {displayedError && <div className="login-error">{displayedError}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className={isOrgLocked ? "form-group" : "form-grid-2"}>
            <div className="form-group">
              <label className="form-label" htmlFor="loc-name">
                {t("LOCATION.NAME")} *
              </label>
              <input
                id="loc-name"
                className="form-input"
                type="text"
                required
                maxLength={255}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            {!isOrgLocked && (
              <div className="form-group">
                <label className="form-label" htmlFor="loc-org">
                  {t("LOCATION.ORGANIZATION")} *
                </label>
                <select
                  id="loc-org"
                  className="form-input"
                  required
                  value={effectiveOrgId}
                  onChange={(e) =>
                    setOrganizationId(e.target.value ? Number(e.target.value) : "")
                  }
                >
                  <option value="">-- {t("LOCATION.ORGANIZATION")} --</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="loc-code">
              {t("LOCATION.LOCATION_CODE")}
            </label>
            <input
              id="loc-code"
              className="form-input"
              type="text"
              maxLength={191}
              value={locationCode}
              onChange={(e) => setLocationCode(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="loc-excerpt">
              {t("LOCATION.DESCRIPTION_EXCERPT")}
            </label>
            <textarea
              id="loc-excerpt"
              className="form-input"
              rows={3}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={isMunicipal}
                  onChange={(e) => setIsMunicipal(e.target.checked)}
                />
                <span>{t("LOCATION.MUNICIPALITY_FLAG")}</span>
              </label>
            </div>

            <div className="form-group">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={unorganizedTerritory}
                  onChange={(e) => setUnorganizedTerritory(e.target.checked)}
                />
                <span>{t("LOCATION.UNORGANIZED_TERRITORY_FLAG")}</span>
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