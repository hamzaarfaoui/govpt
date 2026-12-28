import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { crmApi } from "../../api/crm";
import { useI18n } from "../../i18n";
import type {
  CrmActivity,
  CrmActivityCreatePayload,
  CrmActivityType,
  CrmActivityUpdatePayload,
  CrmContactOption,
  CrmOrganizationOption,
  CrmPipelineStage,
  CrmPropertyOption,
} from "../../types/crm";

export interface CrmActivityInitialContext {
  organization_id?: number;
  property_id?: number | null;
  contact_id?: number | null;
}

interface CrmActivityFormModalProps {
  isOpen: boolean;
  activity: CrmActivity | null;
  initialContext?: CrmActivityInitialContext | null;
  lockedOrganizationId?: number | null;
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
  initialContext,
  lockedOrganizationId = null,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: CrmActivityFormModalProps) {
  const { t } = useI18n();
  const isEdit = Boolean(activity);
  const isOrgScoped = lockedOrganizationId !== null && lockedOrganizationId !== undefined;

  const [organizations, setOrganizations] = useState<CrmOrganizationOption[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);

  const [contacts, setContacts] = useState<CrmContactOption[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactFilter, setContactFilter] = useState("");
  const [debouncedContactFilter, setDebouncedContactFilter] = useState("");

  const [properties, setProperties] = useState<CrmPropertyOption[]>([]);
  const [loadingProperties, setLoadingProperties] = useState(false);
  const [propertyFilter, setPropertyFilter] = useState("");
  const [debouncedPropertyFilter, setDebouncedPropertyFilter] = useState("");

  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [contactId, setContactId] = useState<number | "">("");
  const [propertyId, setPropertyId] = useState<number | "">("");
  const [activityType, setActivityType] = useState<CrmActivityType>("NOTE");
  const [pipelineStage, setPipelineStage] = useState<CrmPipelineStage>("NEW");
  const [summary, setSummary] = useState("");
  const [nextActionAt, setNextActionAt] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const initialContactRef = useRef<number | "">("");
  const initialPropertyRef = useRef<number | "">("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedContactFilter(contactFilter), 250);
    return () => window.clearTimeout(timer);
  }, [contactFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedPropertyFilter(propertyFilter), 250);
    return () => window.clearTimeout(timer);
  }, [propertyFilter]);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);
    setContactFilter("");
    setDebouncedContactFilter("");
    setPropertyFilter("");
    setDebouncedPropertyFilter("");
    setContacts([]);
    setProperties([]);

    if (activity) {
      const nextOrg: number | "" = isOrgScoped
        ? (lockedOrganizationId as number)
        : (activity.organization_id ?? "");
      const nextContact = activity.contact_id ?? "";
      const nextProp = activity.property_id ?? "";
      initialContactRef.current = nextContact;
      initialPropertyRef.current = nextProp;
      setOrganizationId(nextOrg);
      setContactId(nextContact);
      setPropertyId(nextProp);
      setActivityType((activity.activity_type as CrmActivityType) || "NOTE");
      setPipelineStage((activity.pipeline_stage as CrmPipelineStage) || "NEW");
      setSummary(activity.summary ?? "");
      setNextActionAt(activity.next_action_at ? activity.next_action_at.slice(0, 16) : "");
      return;
    }

    const nextOrg: number | "" = isOrgScoped
      ? (lockedOrganizationId as number)
      : (initialContext?.organization_id ?? "");
    const nextContact = initialContext?.contact_id ?? "";
    const nextProp = initialContext?.property_id ?? "";
    initialContactRef.current = nextContact;
    initialPropertyRef.current = nextProp;
    setOrganizationId(nextOrg);
    setContactId(nextContact);
    setPropertyId(nextProp);
    setActivityType("NOTE");
    setPipelineStage("NEW");
    setSummary("");
    setNextActionAt("");

    if (isOrgScoped) return;

    let cancelled = false;
    setLoadingOrgs(true);
    crmApi
      .listOrganizations()
      .then((list: CrmOrganizationOption[]) => {
        if (!cancelled) setOrganizations(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrgs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activity, initialContext, isOrgScoped, lockedOrganizationId]);

  const effectiveOrgId: number | "" = isOrgScoped
    ? (lockedOrganizationId as number)
    : organizationId;

  // Contacts de l'organisation sélectionnée (max 10)
  useEffect(() => {
    if (!isOpen || isEdit || effectiveOrgId === "") {
      setContacts([]);
      return;
    }

    let cancelled = false;
    setLoadingContacts(true);

    crmApi
      .listContactsByOrganization(Number(effectiveOrgId), debouncedContactFilter, 10)
      .then((list: CrmContactOption[]) => {
        if (cancelled) return;
        const limited = list.slice(0, 10);
        setContacts(limited);
        if (
          initialContactRef.current !== "" &&
          !limited.some((c) => c.id === initialContactRef.current)
        ) {
          setContactId("");
        }
      })
      .catch(() => {
        if (!cancelled) setContacts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingContacts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isEdit, effectiveOrgId, debouncedContactFilter]);

  // Propriétés de l'organisation via ses enchères (max 10)
  useEffect(() => {
    if (!isOpen || isEdit || effectiveOrgId === "") {
      setProperties([]);
      return;
    }

    let cancelled = false;
    setLoadingProperties(true);

    crmApi
      .listAuctionsByOrganization(Number(effectiveOrgId))
      .then(async (orgAuctions) => {
        if (cancelled || !orgAuctions.length) return [];
        const batches = await Promise.all(
          orgAuctions.slice(0, 6).map((a) =>
            crmApi
              .listPropertiesByAuction(Number(a.id), debouncedPropertyFilter, 10)
              .catch(() => [])
          )
        );
        const dedup = new Map<number, CrmPropertyOption>();
        for (const batch of batches) {
          for (const p of batch) {
            if (!dedup.has(p.id)) dedup.set(p.id, p);
            if (dedup.size >= 10) break;
          }
          if (dedup.size >= 10) break;
        }
        return Array.from(dedup.values()).slice(0, 10);
      })
      .then((list: CrmPropertyOption[]) => {
        if (cancelled) return;
        setProperties(list);
        if (
          initialPropertyRef.current !== "" &&
          !list.some((p) => p.id === initialPropertyRef.current)
        ) {
          setPropertyId("");
        }
      })
      .catch(() => {
        if (!cancelled) setProperties([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingProperties(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isEdit, effectiveOrgId, debouncedPropertyFilter]);

  const visibleContacts = useMemo(() => {
    const q = contactFilter.trim().toLowerCase();
    const base = !q
      ? contacts
      : contacts.filter((c) => {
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
        });
    return base.slice(0, 10);
  }, [contacts, contactFilter]);

  const visibleProperties = useMemo(() => {
    const q = propertyFilter.trim().toLowerCase();
    const base = !q
      ? properties
      : properties.filter((p) => {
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
        });
    return base.slice(0, 10);
  }, [properties, propertyFilter]);

  function handleOrganizationChange(nextOrg: number | "") {
    if (isOrgScoped) return;
    initialContactRef.current = "";
    initialPropertyRef.current = "";
    setOrganizationId(nextOrg);
    setContactId("");
    setPropertyId("");
    setContactFilter("");
    setDebouncedContactFilter("");
    setPropertyFilter("");
    setDebouncedPropertyFilter("");
  }

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setValidationError(null);

    if (effectiveOrgId === "") {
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
        organization_id: Number(effectiveOrgId),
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

  const editOrgLabel =
    activity?.organization_name ||
    (activity ? t("CRM.ORGANIZATION_FALLBACK", { id: activity.organization_id }) : "—");
  const editContactLabel = activity?.contact_id
    ? activity.contact_label || t("CRM.CONTACT_SHORT", { id: activity.contact_id })
    : "—";
  const editPropertyLabel = activity?.property_id
    ? activity.property_label || t("CRM.PROPERTY_SHORT", { id: activity.property_id })
    : "—";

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
          {isEdit && activity ? (
            <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
              <div className="form-group">
                <label className="form-label">{t("CRM.ORGANIZATION")}</label>
                <div className="form-input" style={{ background: "var(--bg-subtle, #f8fafc)" }}>
                  {editOrgLabel}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{t("CRM.CONTACT")}</label>
                <div className="form-input" style={{ background: "var(--bg-subtle, #f8fafc)" }}>
                  {editContactLabel}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{t("CRM.PROPERTY")}</label>
                <div className="form-input" style={{ background: "var(--bg-subtle, #f8fafc)" }}>
                  {editPropertyLabel}
                </div>
              </div>
            </div>
          ) : (
            <>
              {!isOrgScoped && (
                <div className="form-group">
                  <label className="form-label" htmlFor="crm-org">
                    {t("CRM.ORGANIZATION")} *
                  </label>
                  <select
                    id="crm-org"
                    className="form-input"
                    required
                    disabled={submitting || loadingOrgs}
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
              )}

              {effectiveOrgId !== "" && (
                <div className="form-grid-2">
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
                      disabled={submitting || loadingContacts}
                      style={{ marginBottom: "0.35rem" }}
                    />
                    <select
                      id="crm-contact"
                      className="form-input"
                      disabled={submitting || loadingContacts}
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
                      disabled={submitting || loadingProperties}
                      style={{ marginBottom: "0.35rem" }}
                    />
                    <select
                      id="crm-property"
                      className="form-input"
                      disabled={submitting || loadingProperties}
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
                </div>
              )}
            </>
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