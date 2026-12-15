import { useMemo, useState } from "react";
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
  label = "Localisations autorisées",
  disabled = false,
}: LocationsMultiSelectProps) {
  const [filterText, setFilterText] = useState("");

  const hasOrganization = organizationId !== undefined && organizationId !== "";

  const availableLocations = useMemo(() => {
    if (requireOrganization && !hasOrganization) {
      return [];
    }

    const byOrg = hasOrganization
      ? locations.filter((loc) => loc.organization_id === Number(organizationId))
      : locations;

    const query = filterText.trim().toLowerCase();
    if (!query) return byOrg;

    return byOrg.filter((loc) => {
      const nameMatch = loc.name.toLowerCase().includes(query);
      const codeMatch = (loc.location_code ?? "").toLowerCase().includes(query);
      return nameMatch || codeMatch;
    });
  }, [locations, organizationId, hasOrganization, requireOrganization, filterText]);

  function toggleLocation(id: number) {
    if (disabled) return;
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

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
          {label} ({selectedIds.length} sélectionnée{selectedIds.length > 1 ? "s" : ""})
        </label>
        {selectedIds.length > 0 && !disabled && (
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: "0.2rem 0.55rem", fontSize: "0.75rem" }}
            onClick={() => onChange([])}
          >
            Réinitialiser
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
          Sélectionnez d&apos;abord une organisation pour afficher ses localisations.
        </div>
      ) : (
        <>
          <input
            type="text"
            className="form-input"
            style={{ marginBottom: "0.5rem" }}
            placeholder="Filtrer les localisations par nom ou code..."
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
                Aucune localisation trouvée pour cette organisation.
              </span>
            ) : (
              availableLocations.map((loc) => {
                const checked = selectedIds.includes(loc.id);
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