import { useEffect, useState, type FormEvent } from "react";
import { useI18n } from "../../i18n";
import type {
  OrganizationCreatePayload,
  OrganizationItem,
  OrganizationUpdatePayload,
} from "../../types/organization";

interface OrganizationFormModalProps {
  isOpen: boolean;
  organization: OrganizationItem | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (
    payload: OrganizationCreatePayload | OrganizationUpdatePayload,
    organizationId?: number
  ) => Promise<void>;
}

export function OrganizationFormModal({
  isOpen,
  organization,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: OrganizationFormModalProps) {
  const { t } = useI18n();
  const isEdit = Boolean(organization);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    if (organization) {
      setName(organization.name ?? "");
      setSlug(organization.slug ?? "");
      setEmail(organization.email ?? "");
      setPhone(organization.phone ?? "");
      setAddress(organization.address ?? "");
      setCity(organization.city ?? "");
      setCountry(organization.country ?? "");
      setActive(organization.active ?? true);
    } else {
      setName("");
      setSlug("");
      setEmail("");
      setPhone("");
      setAddress("");
      setCity("");
      setCountry("");
      setActive(true);
    }
  }, [isOpen, organization]);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const basePayload: OrganizationUpdatePayload = {
      name: name.trim(),
      slug: slug.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      address: address.trim() || null,
      city: city.trim() || null,
      country: country.trim() || null,
      active,
    };

    if (isEdit && organization) {
      await onSubmit(basePayload, organization.id);
    } else {
      await onSubmit(
        {
          ...(basePayload as OrganizationCreatePayload),
          name: name.trim(),
          reseller_id: 3,
        }
      );
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="panel-title">
            {isEdit
              ? `${t("ORGANIZATION.EDIT")} #${organization?.id}`
              : t("ORGANIZATION.NEW")}
          </h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {errorMessage && <div className="login-error">{errorMessage}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="org-name">
                {t("ORGANIZATION.NAME")} *
              </label>
              <input
                id="org-name"
                className="form-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="org-slug">
                Slug
              </label>
              <input
                id="org-slug"
                className="form-input"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="org-email">
                {t("ORGANIZATION.EMAIL")}
              </label>
              <input
                id="org-email"
                className="form-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="org-phone">
                {t("ORGANIZATION.PHONE")}
              </label>
              <input
                id="org-phone"
                className="form-input"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="org-address">
              {t("ORGANIZATION.ADDRESS")}
            </label>
            <input
              id="org-address"
              className="form-input"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="org-city">
                Ville
              </label>
              <input
                id="org-city"
                className="form-input"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="org-country">
                Pays
              </label>
              <input
                id="org-country"
                className="form-input"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="check-label">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              <span>Actif</span>
            </label>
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