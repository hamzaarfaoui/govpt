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
  lockedOrganizationId?: number | null;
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
  lockedOrganizationId = null,
  onClose,
  onImported,
}: PropertyImportModalProps) {
  const { t } = useI18n();
  const isOrgLocked = lockedOrganizationId !== null && lockedOrganizationId !== undefined;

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
    setOrganizationId(isOrgLocked ? (lockedOrganizationId as number) : "");
    setAuctionId("");
    setSelectedFile(null);
    setUseDefaultAddress(false);
    setErrorMsg(null);
    setPreviewResult(null);
    setLoadingDryRun(false);
    setConfirming(false);
  }, [isOpen, isOrgLocked, lockedOrganizationId]);

  const effectiveOrgId: number | "" = isOrgLocked
    ? (lockedOrganizationId as number)
    : organizationId;

  const filteredAuctions = useMemo(() => {
    if (effectiveOrgId === "") return [];
    return auctions.filter((a) => Number(a.organization_id) === Number(effectiveOrgId));
  }, [auctions, effectiveOrgId]);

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
    if (isOrgLocked) return;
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
      setErrorMsg(
        err instanceof Error ? err.message : t("PROPERTY.TEMPLATE_DOWNLOAD_ERROR")
      );
    } finally {
      setDownloadingTemplate(false);
    }
  }

  function handleDownloadErrorReportCsv() {
    const errors = previewResult?.errors ?? [];
    if (errors.length === 0) return;

    const lines = [
      [
        t("PROPERTY.ERROR_REPORT_HEADER_SOURCE"),
        t("PROPERTY.ERROR_REPORT_HEADER_ERROR"),
      ]
        .map(escapeCsvCell)
        .join(";"),
      ...errors.map((err) => [err.name, err.error].map(escapeCsvCell).join(";")),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const baseName = (selectedFile?.name || "import_proprietes").replace(/\.[^.]+$/, "");
    link.href = url;
    link.download = t("PROPERTY.ERROR_REPORT_FILENAME", { base: baseName });
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleDryRunImport(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (auctionId === "") {
      setErrorMsg(t("PROPERTY.REQUIRED_AUCTION"));
      return;
    }
    if (!selectedFile) {
      setErrorMsg(t("PROPERTY.REQUIRED_EXCEL_FILE"));
      return;
    }

    setLoadingDryRun(true);
    try {
      const res = await propertiesApi.importProperties({
        file: selectedFile,
        auction_id: Number(auctionId),
        organization_id: effectiveOrgId === "" ? undefined : Number(effectiveOrgId),
        use_default_address: useDefaultAddress,
        dry_run: true,
      });
      setPreviewResult(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t("PROPERTY.DRY_RUN_ERROR")
      );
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
        organization_id: effectiveOrgId === "" ? undefined : Number(effectiveOrgId),
        use_default_address: useDefaultAddress,
        dry_run: false,
      });
      await onImported();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t("PROPERTY.CONFIRM_IMPORT_ERROR")
      );
    } finally {
      setConfirming(false);
    }
  }

  const busy = loadingDryRun || confirming || downloadingTemplate;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: "780px" }}>
        <div className="modal-header">
          <h2 className="panel-title">{t("PROPERTY.IMPORT_TITLE")}</h2>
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
            {downloadingTemplate ? t("COMMON.LOADING") : t("PROPERTY.DOWNLOAD_TEMPLATE")}
          </button>

          <label className="btn-secondary" style={{ cursor: busy ? "not-allowed" : "pointer", margin: 0 }}>
            {selectedFile
              ? t("PROPERTY.FILE_SELECTED", { name: selectedFile.name })
              : t("PROPERTY.CHOOSE_EXCEL_FILE")}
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
          <div className={isOrgLocked ? "form-group" : "form-grid-2"}>
            {!isOrgLocked && (
              <div className="form-group">
                <label className="form-label" htmlFor="import-org">
                  {t("PROPERTY.ORGANIZATION")}
                </label>
                <select
                  id="import-org"
                  className="form-input"
                  disabled={busy}
                  value={effectiveOrgId}
                  onChange={(e) =>
                    handleOrganizationChange(e.target.value ? Number(e.target.value) : "")
                  }
                >
                  <option value="">{t("PROPERTY.SELECT_ORG_OPTION")}</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="import-auction">
                {t("PROPERTY.AUCTION")} *
              </label>
              <select
                id="import-auction"
                className="form-input"
                required
                disabled={effectiveOrgId === "" || busy}
                value={auctionId}
                onChange={(e) => {
                  setAuctionId(e.target.value ? Number(e.target.value) : "");
                  setPreviewResult(null);
                }}
              >
                <option value="">
                  {effectiveOrgId === ""
                    ? t("PROPERTY.SELECT_ORG_FIRST")
                    : t("PROPERTY.SELECT_AUCTION")}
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
              <span>{t("PROPERTY.USE_DEFAULT_ADDRESS")}</span>
            </label>
          </div>

          {!previewResult && (
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
                {t("COMMON.CANCEL")}
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {loadingDryRun ? t("COMMON.LOADING") : t("PROPERTY.SIMULATE_IMPORT")}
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
                {t("PROPERTY.IMPORT_PREVIEW")}
                {rowsRead !== null
                  ? ` • ${t("PROPERTY.ROWS_ANALYZED", { count: rowsRead })}`
                  : ""}
              </div>
              {previewResult.errors && previewResult.errors.length > 0 && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleDownloadErrorReportCsv}
                  disabled={busy}
                >
                  {t("PROPERTY.DOWNLOAD_ERROR_CSV")}
                </button>
              )}
            </div>

            <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th>{t("PROPERTY.IMPORT_STATS.PROPERTIES_ADDED")}</th>
                  <th>{t("PROPERTY.IMPORT_STATS.PROPERTIES_UPDATED")}</th>
                  <th>{t("PROPERTY.IMPORT_STATS.CONTACTS_ADDED")}</th>
                  <th>{t("PROPERTY.IMPORT_STATS.CONTACTS_UPDATED")}</th>
                  <th>{t("PROPERTY.IMPORT_STATS.EMPTY_ADDRESSES")}</th>
                  <th>{t("PROPERTY.IMPORT_STATS.INVALID_ADDRESSES")}</th>
                  <th>{t("PROPERTY.IMPORT_STATS.ERRORS")}</th>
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
                  {t("PROPERTY.COLUMN_MAPPING_DETECTED", { count: detectedMapping.length })}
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
                  {t("PROPERTY.ERRORS_DETAIL", { count: previewResult.errors.length })}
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
                {t("COMMON.CANCEL")}
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleConfirmImport}
                disabled={busy}
              >
                {confirming ? t("COMMON.LOADING") : t("PROPERTY.CONFIRM_IMPORT")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}