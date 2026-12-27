import { useMemo, useState } from "react";
import { useI18n } from "../../i18n";
import type { LocationItem } from "../../types/location";

interface LocationsMultiSelectProps {
  locations: LocationItem[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  organizationId?: number | "";
  requireOrganization?: boolean;
  label?: string;
  disabled?: boolean;
}

export function LocationsMultiSelect({
  locations,
  selectedIds,
  onChange,
  organizationId,
  requireOrganization = true,
  label,
  disabled = false,
}: LocationsMultiSelectProps) {
  const { t } = useI18n();
  const [filterText, setFilterText] = useState("");

  const resolvedLabel = label ?? t("LOCATION.ALLOWED_LOCATIONS");
  const hasOrganization = organizationId !== undefined && organizationId !== "";
  const normalizedSelectedIds = useMemo(
    () => selectedIds.map((id) => Number(id)),
    [selectedIds]
  );

  const availableLocations = useMemo(() => {
    if (requireOrganization && !hasOrganization) {
      return [];
    }

    const selectedSet = new Set(normalizedSelectedIds);

    const byOrg = hasOrganization
      ? locations.filter(
          (loc) =>
            Number(loc.organization_id) === Number(organizationId) ||
            selectedSet.has(Number(loc.id))
        )
      : locations;

    const query = filterText.trim().toLowerCase();
    const filtered = !query
      ? byOrg
      : byOrg.filter((loc) => {
          const nameMatch = loc.name.toLowerCase().includes(query);
          const codeMatch = (loc.location_code ?? "").toLowerCase().includes(query);
          return nameMatch || codeMatch;
        });

    return [...filtered].sort((a, b) => {
      const aSelected = selectedSet.has(Number(a.id)) ? 0 : 1;
      const bSelected = selectedSet.has(Number(b.id)) ? 0 : 1;
      return aSelected - bSelected;
    });
  }, [
    locations,
    organizationId,
    hasOrganization,
    requireOrganization,
    filterText,
    normalizedSelectedIds,
  ]);

  function toggleLocation(id: number) {
    if (disabled) return;
    const numericId = Number(id);
    if (normalizedSelectedIds.includes(numericId)) {
      onChange(normalizedSelectedIds.filter((item) => item !== numericId));
    } else {
      onChange([...normalizedSelectedIds, numericId]);
    }
  }

  const count = normalizedSelectedIds.length;
  const selectedLabel =
    count > 1
      ? t("LOCATION.SELECTED_COUNT_PLURAL", { count })
      : t("LOCATION.SELECTED_COUNT_SINGULAR", { count });

  return (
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
          {resolvedLabel} ({selectedLabel})
        </label>
        {count > 0 && !disabled && (
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: "0.2rem 0.55rem", fontSize: "0.75rem" }}
            onClick={() => onChange([])}
          >
            {t("LOCATION.RESET")}
          </button>
        )}
      </div>

      {requireOrganization && !hasOrganization ? (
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
          {t("LOCATION.SELECT_ORG_FIRST_LOCATIONS")}
        </div>
      ) : (
        <>
          <input
            type="text"
            className="form-input"
            style={{ marginBottom: "0.5rem" }}
            placeholder={t("LOCATION.FILTER_LOCATIONS_PLACEHOLDER")}
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            disabled={disabled}
          />

          <div
            style={{
              maxHeight: "160px",
              overflowY: "auto",
              border: "1px solid #cbd5e1",
              borderRadius: "0.5rem",
              padding: "0.5rem 0.75rem",
              backgroundColor: "#f8fafc",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: "0.4rem",
            }}
          >
            {availableLocations.length === 0 ? (
              <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
                {t("LOCATION.NO_LOCATIONS_FOR_ORG")}
              </span>
            ) : (
              availableLocations.map((loc) => {
                const checked = normalizedSelectedIds.includes(Number(loc.id));
                return (
                  <label
                    key={loc.id}
                    className="check-label"
                    style={{ fontSize: "0.85rem", margin: 0 }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleLocation(loc.id)}
                    />
                    <span>
                      {loc.name}
                      {loc.location_code ? ` (${loc.location_code})` : ""}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}