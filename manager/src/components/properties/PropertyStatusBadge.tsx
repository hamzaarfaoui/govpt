import { useI18n } from "../../i18n";

const STATUS_CLASS_MAP: Record<string, string> = {
  PENDING: "property-status--pending",
  ACTIVE: "property-status--active",
  APPROVED: "property-status--approved",
  CONFIRMED: "property-status--confirmed",
  CANCEL: "property-status--cancel",
  SOLD: "property-status--sold",
};

interface PropertyStatusBadgeProps {
  status?: string | null;
}

export function PropertyStatusBadge({ status }: PropertyStatusBadgeProps) {
  const { t } = useI18n();
  const normalized = (status || "").trim().toUpperCase();

  if (!normalized) {
    return <span className="property-status property-status--unknown">—</span>;
  }

  const key = `PROPERTY.STATUS_LABELS.${normalized}`;
  const translated = t(key);
  const label = translated === key ? status! : translated;
  const modifier = STATUS_CLASS_MAP[normalized] ?? "property-status--unknown";

  return <span className={`property-status ${modifier}`}>{label}</span>;
}