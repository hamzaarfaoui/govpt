import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { propertiesApi } from "../../api/properties";
import { useI18n } from "../../i18n";
import type { AuctionItem } from "../../types/auction";
import type { OrganizationItem } from "../../types/organization";
import type { PropertyImportResponse } from "../../types/property_import";

interface PropertyImportModalProps {
  isOpen: boolean;
  organizations: OrganizationItem[];
  auctions: AuctionItem[];
  onClose: () => void;
  onImported: () => Promise<void> | void;
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function PropertyImportModal({
  isOpen,
  organizations,
  auctions,
  onClose,
  onImported,
}: PropertyImportModalProps) {
  const { t } = useI18n();

  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [auctionId, setAuctionId] = useState<number | "">("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [useDefaultAddress, setUseDefaultAddress] = useState(false);

  const [loadingDryRun, setLoadingDryRun] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<PropertyImportResponse | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setOrganizationId("");
    setAuctionId("");
    setSelectedFile(null);
    setUseDefaultAddress(false);
    setErrorMsg(null);
    setPreviewResult(null);
    setLoadingDryRun(false);
    setConfirming(false);
  }, [isOpen]);

  const filteredAuctions = useMemo(() => {
    if (organizationId === "") return [];
    return auctions.filter((a) => a.organization_id === Number(organizationId));
  }, [auctions, organizationId]);

  const detectedMapping = useMemo(() => {
    const raw = previewResult?.meta?.column_mapping;
    if (!raw || typeof raw !== "object") return [] as Array<[string, string]>;
    return Object.entries(raw as Record<string, unknown>).map(([k, v]) => [
      String(k),
      String(v ?? ""),
    ]);
  }, [previewResult]);

  const rowsRead = useMemo(() => {
    const raw = previewResult?.meta?.rows_read;
    return typeof raw === "number" ? raw : null;
  }, [previewResult]);

  if (!isOpen) return null;

  function handleOrganizationChange(nextOrg: number | "") {
    setOrganizationId(nextOrg);
    setAuctionId("");
    setPreviewResult(null);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    setPreviewResult(null);
    setErrorMsg(null);
  }

  async function handleDownloadTemplate() {
    setDownloadingTemplate(true);
    setErrorMsg(null);
    try {
      await propertiesApi.downloadImportTemplate();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur de téléchargement.");
    } finally {
      setDownloadingTemplate(false);
    }
  }

  function handleDownloadErrorReportCsv() {
    const errors = previewResult?.errors ?? [];
    if (errors.length === 0) return;

    const lines = [
      ["ligne_ou_source", "erreur"].map(escapeCsvCell).join(";"),
      ...errors.map((err) => [err.name, err.error].map(escapeCsvCell).join(";")),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const baseName = (selectedFile?.name || "import_proprietes").replace(/\.[^.]+$/, "");
    link.href = url;
    link.download = `rapport_erreurs_${baseName}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleDryRunImport(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (auctionId === "") {
      setErrorMsg("Veuillez sélectionner un encan.");
      return;
    }
    if (!selectedFile) {
      setErrorMsg("Veuillez sélectionner un fichier Excel.");
      return;
    }

    setLoadingDryRun(true);
    try {
      const res = await propertiesApi.importProperties({
        file: selectedFile,
        auction_id: Number(auctionId),
        organization_id: organizationId === "" ? undefined : Number(organizationId),
        use_default_address: useDefaultAddress,
        dry_run: true,
      });
      setPreviewResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'analyse d'import.");
    } finally {
      setLoadingDryRun(false);
    }
  }

  async function handleConfirmImport() {
    if (!selectedFile || auctionId === "") return;
    setConfirming(true);
    setErrorMsg(null);
    try {
      await propertiesApi.importProperties({
        file: selectedFile,
        auction_id: Number(auctionId),
        organization_id: organizationId === "" ? undefined : Number(organizationId),
        use_default_address: useDefaultAddress,
        dry_run: false,
      });
      await onImported();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de la confirmation d'import.");
    } finally {
      setConfirming(false);
    }
  }

  const busy = loadingDryRun || confirming || downloadingTemplate;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: "780px" }}>
        <div className="modal-header">
          <h2 className="panel-title">Importer des propriétés</h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {errorMsg && <div className="login-error">{errorMsg}</div>}

        <div
          style={{
            display: "flex",
            gap: "0.75rem",
            flexWrap: "wrap",
            alignItems: "center",
            marginBottom: "1rem",
          }}
        >
          <button
            type="button"
            className="btn-secondary"
            onClick={handleDownloadTemplate}
            disabled={busy}
          >
            {downloadingTemplate ? t("COMMON.LOADING") : "Télécharger le modèle"}
          </button>

          <label className="btn-secondary" style={{ cursor: busy ? "not-allowed" : "pointer", margin: 0 }}>
            {selectedFile ? `Fichier : ${selectedFile.name}` : "Choisir le fichier Excel"}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              style={{ display: "none" }}
              disabled={busy}
              onChange={handleFileChange}
            />
          </label>
        </div>

        <form onSubmit={handleDryRunImport} className="modal-form">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="import-org">
                {t("PROPERTY.ORGANIZATION")}
              </label>
              <select
                id="import-org"
                className="form-input"
                disabled={busy}
                value={organizationId}
                onChange={(e) =>
                  handleOrganizationChange(e.target.value ? Number(e.target.value) : "")
                }
              >
                <option value="">-- Séléctionner une organization --</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="import-auction">
                Encan *
              </label>
              <select
                id="import-auction"
                className="form-input"
                required
                disabled={organizationId === "" || busy}
                value={auctionId}
                onChange={(e) => {
                  setAuctionId(e.target.value ? Number(e.target.value) : "");
                  setPreviewResult(null);
                }}
              >
                <option value="">
                  {organizationId === ""
                    ? "-- Choisir d'abord une organisation --"
                    : "-- Sélectionner un encan --"}
                </option>
                {filteredAuctions.map((auc) => (
                  <option key={auc.id} value={auc.id}>
                    {auc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="check-label">
              <input
                type="checkbox"
                checked={useDefaultAddress}
                disabled={busy}
                onChange={(e) => setUseDefaultAddress(e.target.checked)}
              />
              <span>Utiliser l&apos;adresse par défaut si manquante</span>
            </label>
          </div>

          {!previewResult && (
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                {t("COMMON.CANCEL")}
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {loadingDryRun ? t("COMMON.LOADING") : "Simuler l'import"}
              </button>
            </div>
          )}
        </form>

        {previewResult && (
          <div style={{ marginTop: "1rem" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.75rem",
                flexWrap: "wrap",
                marginBottom: "0.5rem",
              }}
            >
              <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                Aperçu de l&apos;import
                {rowsRead !== null ? ` • ${rowsRead} ligne${rowsRead > 1 ? "s" : ""} analysée${rowsRead > 1 ? "s" : ""}` : ""}
              </div>
              {previewResult.errors && previewResult.errors.length > 0 && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleDownloadErrorReportCsv}
                  disabled={busy}
                >
                  Télécharger le rapport d&apos;erreurs (CSV)
                </button>
              )}
            </div>

            <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th>Propriétés ajoutées</th>
                  <th>Propriétés mises à jour</th>
                  <th>Contacts ajoutés</th>
                  <th>Contacts mis à jour</th>
                  <th>Adresses vides</th>
                  <th>Adresses incorrectes</th>
                  <th>Erreurs</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{previewResult.propertiesAdded}</td>
                  <td>{previewResult.propertiesUpdated}</td>
                  <td>{previewResult.contactsAdded}</td>
                  <td>{previewResult.contactsUpdated}</td>
                  <td>{previewResult.contactEmtyAddress}</td>
                  <td>{previewResult.contactIncorrectAddress}</td>
                  <td>{previewResult.errors?.length ?? 0}</td>
                </tr>
              </tbody>
            </table>

            {detectedMapping.length > 0 && (
              <details
                style={{
                  marginTop: "0.75rem",
                  border: "1px solid #e2e8f0",
                  borderRadius: "0.5rem",
                  padding: "0.5rem 0.75rem",
                  backgroundColor: "#f8fafc",
                }}
              >
                <summary style={{ cursor: "pointer", fontSize: "0.85rem", fontWeight: 600 }}>
                  Mapping des colonnes détecté ({detectedMapping.length})
                </summary>
                <div
                  style={{
                    marginTop: "0.5rem",
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                    gap: "0.35rem 0.75rem",
                    fontSize: "0.8rem",
                  }}
                >
                  {detectedMapping.map(([sourceCol, targetCol]) => (
                    <div key={`${sourceCol}->${targetCol}`}>
                      <code>{sourceCol}</code> → <strong>{targetCol}</strong>
                    </div>
                  ))}
                </div>
              </details>
            )}

            {previewResult.errors && previewResult.errors.length > 0 && (
              <div style={{ marginTop: "0.75rem" }}>
                <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "#b91c1c" }}>
                  Détail des erreurs ({previewResult.errors.length})
                </div>
                <ul style={{ margin: "0.35rem 0 0", paddingLeft: "1.25rem", fontSize: "0.82rem" }}>
                  {previewResult.errors.map((errItem, idx) => (
                    <li key={idx}>
                      <strong>{errItem.name}</strong> : {errItem.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="modal-actions" style={{ marginTop: "1rem" }}>
              <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                Annuler
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleConfirmImport}
                disabled={busy}
              >
                {confirming ? t("COMMON.LOADING") : "Confirmer l'import"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}