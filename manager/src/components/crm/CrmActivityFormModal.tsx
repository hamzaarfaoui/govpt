import { useEffect, useMemo, useState, type FormEvent } from "react";
import { crmApi } from "../../api/crm";
import { useI18n } from "../../i18n";
import type {
  CrmActivity,
  CrmActivityCreatePayload,
  CrmActivityType,
  CrmActivityUpdatePayload,
  CrmAuctionOption,
  CrmContactOption,
  CrmOrganizationOption,
  CrmPipelineStage,
  CrmPropertyOption,
} from "../../types/crm";

interface CrmActivityFormModalProps {
  isOpen: boolean;
  activity: CrmActivity | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (
    payload: CrmActivityCreatePayload | CrmActivityUpdatePayload,
    activityId?: number
  ) => Promise<void>;
}

const ACTIVITY_TYPES: CrmActivityType[] = ["CALL", "EMAIL", "FOLLOW_UP", "NOTE"];
const PIPELINE_STAGES: CrmPipelineStage[] = ["NEW", "IN_REVIEW", "VALIDATED", "MIGRATED"];

function formatContactLabel(c: CrmContactOption): string {
  const parts = [
    c.company_name,
    c.first_name,
    c.last_name,
    c.adress,
    c.city,
    c.state,
    c.zipcode,
    c.country,
  ].filter((v): v is string => Boolean(v && String(v).trim()));
  return parts.length > 0 ? parts.join(" • ") : `#${c.id}`;
}

function formatPropertyLabel(p: CrmPropertyOption): string {
  const parts = [
    p.property_number !== null && p.property_number !== undefined
      ? `#${p.property_number}`
      : null,
    p.adress,
    p.city,
    p.state,
    p.zipcode,
    p.country,
  ].filter((v): v is string => Boolean(v && String(v).trim()));
  return parts.length > 0 ? parts.join(" • ") : `#${p.id}`;
}

export function CrmActivityFormModal({
  isOpen,
  activity,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: CrmActivityFormModalProps) {
  const { t } = useI18n();
  const isEdit = Boolean(activity);

  // Uniquement organisations au départ
  const [organizations, setOrganizations] = useState<CrmOrganizationOption[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);

  // Chargés uniquement quand une organisation est sélectionnée
  const [auctions, setAuctions] = useState<CrmAuctionOption[]>([]);
  const [loadingAuctions, setLoadingAuctions] = useState(false);

  const [contacts, setContacts] = useState<CrmContactOption[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactFilter, setContactFilter] = useState("");

  // Chargées uniquement quand un encan est sélectionné
  const [properties, setProperties] = useState<CrmPropertyOption[]>([]);
  const [loadingProperties, setLoadingProperties] = useState(false);
  const [propertyFilter, setPropertyFilter] = useState("");

  // Valeurs du formulaire
  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [contactId, setContactId] = useState<number | "">("");
  const [auctionId, setAuctionId] = useState<number | "">("");
  const [propertyId, setPropertyId] = useState<number | "">("");
  const [activityType, setActivityType] = useState<CrmActivityType>("NOTE");
  const [pipelineStage, setPipelineStage] = useState<CrmPipelineStage>("NEW");
  const [summary, setSummary] = useState("");
  const [nextActionAt, setNextActionAt] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  // 1. À l'ouverture : charger uniquement la liste des organisations
  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);
    setContactFilter("");
    setPropertyFilter("");
    setAuctions([]);
    setContacts([]);
    setProperties([]);

    if (activity) {
      setOrganizationId(activity.organization_id ?? "");
      setContactId(activity.contact_id ?? "");
      setAuctionId("");
      setPropertyId(activity.property_id ?? "");
      setActivityType((activity.activity_type as CrmActivityType) || "NOTE");
      setPipelineStage((activity.pipeline_stage as CrmPipelineStage) || "NEW");
      setSummary(activity.summary ?? "");
      setNextActionAt(activity.next_action_at ? activity.next_action_at.slice(0, 16) : "");
    } else {
      setOrganizationId("");
      setContactId("");
      setAuctionId("");
      setPropertyId("");
      setActivityType("NOTE");
      setPipelineStage("NEW");
      setSummary("");
      setNextActionAt("");
    }

    let cancelled = false;
    setLoadingOrgs(true);
    crmApi
      .listOrganizations()
      .then((list) => {
        if (!cancelled) setOrganizations(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrgs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activity]);

  // 2. Quand une organisation est sélectionnée : charger auctions et contacts (limit 10)
  useEffect(() => {
    if (!isOpen || organizationId === "") {
      setAuctions([]);
      setContacts([]);
      return;
    }

    let cancelled = false;
    setLoadingAuctions(true);
    setLoadingContacts(true);

    crmApi
      .listAuctionsByOrganization(Number(organizationId))
      .then((list) => {
        if (!cancelled) setAuctions(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingAuctions(false);
      });

    crmApi
      .listContactsByOrganization(Number(organizationId), "", 10)
      .then((list) => {
        if (!cancelled) setContacts(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingContacts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, organizationId]);

  // 3. Quand un encan est sélectionné : charger properties (limit 10)
  useEffect(() => {
    if (!isOpen || auctionId === "") {
      setProperties([]);
      return;
    }

    let cancelled = false;
    setLoadingProperties(true);

    crmApi
      .listPropertiesByAuction(Number(auctionId), "", 10)
      .then((list) => {
        if (!cancelled) setProperties(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingProperties(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, auctionId]);

  // Filtrage local instantané des 10 contacts chargés sur les champs demandés
  const visibleContacts = useMemo(() => {
    const q = contactFilter.trim().toLowerCase();
    if (!q) return contacts.slice(0, 10);
    return contacts
      .filter((c) => {
        const hay = [
          c.company_name,
          c.first_name,
          c.last_name,
          c.adress,
          c.city,
          c.state,
          c.zipcode,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 10);
  }, [contacts, contactFilter]);

  // Filtrage local instantané des 10 propriétés chargées sur les champs demandés
  const visibleProperties = useMemo(() => {
    const q = propertyFilter.trim().toLowerCase();
    if (!q) return properties.slice(0, 10);
    return properties
      .filter((p) => {
        const hay = [
          p.property_number !== null && p.property_number !== undefined
            ? String(p.property_number)
            : null,
          p.adress,
          p.city,
          p.state,
          p.zipcode,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 10);
  }, [properties, propertyFilter]);

  function handleOrganizationChange(nextOrg: number | "") {
    setOrganizationId(nextOrg);
    setAuctionId("");
    setContactId("");
    setPropertyId("");
    setContactFilter("");
    setPropertyFilter("");
  }

  function handleAuctionChange(nextAuction: number | "") {
    setAuctionId(nextAuction);
    setPropertyId("");
    setPropertyFilter("");
  }

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setValidationError(null);

    if (organizationId === "") {
      setValidationError(t("CRM.ERROR_ORG_REQUIRED"));
      return;
    }
    if (!summary.trim()) {
      setValidationError(t("CRM.ERROR_SUMMARY_REQUIRED"));
      return;
    }

    if (isEdit && activity) {
      const payload: CrmActivityUpdatePayload = {
        activity_type: activityType,
        pipeline_stage: pipelineStage,
        summary: summary.trim(),
        next_action_at: nextActionAt ? new Date(nextActionAt).toISOString() : null,
      };
      await onSubmit(payload, activity.id);
    } else {
      const payload: CrmActivityCreatePayload = {
        organization_id: Number(organizationId),
        contact_id: contactId === "" ? null : Number(contactId),
        property_id: propertyId === "" ? null : Number(propertyId),
        activity_type: activityType,
        pipeline_stage: pipelineStage,
        summary: summary.trim(),
        next_action_at: nextActionAt ? new Date(nextActionAt).toISOString() : null,
      };
      await onSubmit(payload);
    }
  }

  const displayedError = validationError || errorMessage;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: "760px" }}>
        <div className="modal-header">
          <h2 className="panel-title">
            {isEdit ? `${t("CRM.EDIT")} #${activity?.id}` : t("CRM.NEW")}
          </h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {displayedError && <div className="login-error">{displayedError}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          {/* 1. Organisation uniquement au départ */}
          <div className="form-group">
            <label className="form-label" htmlFor="crm-org">
              {t("CRM.ORGANIZATION")} *
            </label>
            <select
              id="crm-org"
              className="form-input"
              required
              disabled={isEdit || submitting || loadingOrgs}
              value={organizationId}
              onChange={(e) =>
                handleOrganizationChange(e.target.value ? Number(e.target.value) : "")
              }
            >
              <option value="">
                {loadingOrgs ? t("COMMON.LOADING") : t("CRM.SELECT_ORGANIZATION")}
              </option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Affiché uniquement après sélection d'une organisation */}
          {organizationId !== "" && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="crm-auction">
                  {t("CRM.AUCTION")}
                </label>
                <select
                  id="crm-auction"
                  className="form-input"
                  disabled={isEdit || submitting || loadingAuctions}
                  value={auctionId}
                  onChange={(e) =>
                    handleAuctionChange(e.target.value ? Number(e.target.value) : "")
                  }
                >
                  <option value="">
                    {loadingAuctions ? t("COMMON.LOADING") : t("CRM.SELECT_AUCTION")}
                  </option>
                  {auctions.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="crm-contact">
                  {t("CRM.CONTACT")}
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder={t("CRM.FILTER_CONTACT_PLACEHOLDER")}
                  value={contactFilter}
                  onChange={(e) => setContactFilter(e.target.value)}
                  disabled={isEdit || submitting || loadingContacts}
                  style={{ marginBottom: "0.35rem" }}
                />
                <select
                  id="crm-contact"
                  className="form-input"
                  disabled={isEdit || submitting || loadingContacts}
                  value={contactId}
                  onChange={(e) =>
                    setContactId(e.target.value ? Number(e.target.value) : "")
                  }
                >
                  <option value="">
                    {loadingContacts
                      ? t("COMMON.LOADING")
                      : visibleContacts.length === 0
                      ? t("CRM.NO_RESULTS")
                      : t("CRM.SELECT_CONTACT")}
                  </option>
                  {visibleContacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatContactLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* 3. Affiché uniquement après sélection d'un encan */}
          {organizationId !== "" && auctionId !== "" && (
            <div className="form-group">
              <label className="form-label" htmlFor="crm-property">
                {t("CRM.PROPERTY")}
              </label>
              <input
                type="text"
                className="form-input"
                placeholder={t("CRM.FILTER_PROPERTY_PLACEHOLDER")}
                value={propertyFilter}
                onChange={(e) => setPropertyFilter(e.target.value)}
                disabled={isEdit || submitting || loadingProperties}
                style={{ marginBottom: "0.35rem" }}
              />
              <select
                id="crm-property"
                className="form-input"
                disabled={isEdit || submitting || loadingProperties}
                value={propertyId}
                onChange={(e) =>
                  setPropertyId(e.target.value ? Number(e.target.value) : "")
                }
              >
                <option value="">
                  {loadingProperties
                    ? t("COMMON.LOADING")
                    : visibleProperties.length === 0
                    ? t("CRM.NO_RESULTS")
                    : t("CRM.SELECT_PROPERTY")}
                </option>
                {visibleProperties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatPropertyLabel(p)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="form-group">
              <label className="form-label" htmlFor="crm-type">
                {t("CRM.ACTIVITY_TYPE")} *
              </label>
              <select
                id="crm-type"
                className="form-input"
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as CrmActivityType)}
                disabled={submitting}
              >
                {ACTIVITY_TYPES.map((typeKey) => (
                  <option key={typeKey} value={typeKey}>
                    {t(`CRM.TYPES.${typeKey}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="crm-stage">
                {t("CRM.PIPELINE_STAGE")} *
              </label>
              <select
                id="crm-stage"
                className="form-input"
                value={pipelineStage}
                onChange={(e) => setPipelineStage(e.target.value as CrmPipelineStage)}
                disabled={submitting}
              >
                {PIPELINE_STAGES.map((stageKey) => (
                  <option key={stageKey} value={stageKey}>
                    {t(`CRM.STAGES.${stageKey}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="crm-next-action">
                {t("CRM.NEXT_ACTION_AT")}
              </label>
              <input
                id="crm-next-action"
                className="form-input"
                type="datetime-local"
                value={nextActionAt}
                onChange={(e) => setNextActionAt(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="crm-summary">
              {t("CRM.SUMMARY")} *
            </label>
            <textarea
              id="crm-summary"
              className="form-input"
              rows={3}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              disabled={submitting}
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