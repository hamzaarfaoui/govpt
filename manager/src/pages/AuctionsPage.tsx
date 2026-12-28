import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { auctionsApi } from "../api/auctions";
import { locationsApi } from "../api/locations";
import { organizationsApi } from "../api/organizations";
import { useAuth } from "../auth/AuthContext";
import { AuctionFormModal } from "../components/auctions/AuctionFormModal";
import { useI18n } from "../i18n";
import { AUCTION_TYPE_OPTIONS } from "../types/auction";
import type {
  AuctionCreatePayload,
  AuctionItem,
  AuctionUpdatePayload,
  PaginationMeta,
} from "../types/auction";
import type { LocationItem } from "../types/location";
import type { OrganizationItem } from "../types/organization";

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const anyErr = err as { message?: string; detail?: string; data?: { detail?: string } };
    if (typeof anyErr.detail === "string" && anyErr.detail.trim()) return anyErr.detail;
    if (typeof anyErr.data?.detail === "string" && anyErr.data.detail.trim()) {
      return anyErr.data.detail;
    }
    if (typeof anyErr.message === "string" && anyErr.message.trim()) return anyErr.message;
  }
  return fallback;
}

function formatDateTime(value?: string | null, locale = "fr-CA"): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatAuctionType(value: string): string {
  const found = AUCTION_TYPE_OPTIONS.find((opt) => opt.value === value);
  return found ? found.label : value;
}

export function AuctionsPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const userOrgId = user?.organization_id ?? null;
  const isOrgScoped = userOrgId !== null;
  const dateLocale = locale === "en" ? "en-CA" : "fr-CA";

  const [auctions, setAuctions] = useState<AuctionItem[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedOrgId, setSelectedOrgId] = useState<number | "">("");
  const [auctionTypeFilter, setAuctionTypeFilter] = useState("");

  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAuction, setEditingAuction] = useState<AuctionItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    organizationsApi
      .listOptions()
      .then((list) => {
        if (!cancelled) setOrganizations(list);
      })
      .catch(() => {
        if (!cancelled) setOrganizations([]);
      });

    locationsApi
      .list({ page: 1, per_page: 100 })
      .then((res) => {
        if (!cancelled) setLocations(res.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setLocations([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const fetchAuctions = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setPageError(null);
      try {
        const res = await auctionsApi.list({
          page: targetPage,
          per_page: meta.per_page,
          search: search || undefined,
          organization_id: isOrgScoped
            ? userOrgId
            : selectedOrgId === ""
            ? undefined
            : Number(selectedOrgId),
          auction_type: auctionTypeFilter.trim() || undefined,
        });
        setAuctions(res.items ?? []);
        setMeta(
          res.meta ?? {
            page: targetPage,
            per_page: meta.per_page,
            total: (res.items ?? []).length,
            total_pages: 1,
          }
        );
      } catch (err) {
        setPageError(extractErrorMessage(err, t("AUCTION.LOAD_ERROR")));
      } finally {
        setLoading(false);
      }
    },
    [meta.per_page, search, isOrgScoped, userOrgId, selectedOrgId, auctionTypeFilter, t]
  );

  useEffect(() => {
    fetchAuctions(1);
  }, [fetchAuctions]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
  }

  function openCreateModal() {
    setEditingAuction(null);
    setModalError(null);
    setActionNotice(null);
    setModalOpen(true);
  }

  async function openEditModal(auction: AuctionItem) {
    setModalError(null);
    setActionNotice(null);
    setEditingAuction(auction);
    setModalOpen(true);

    try {
      const fullAuction = await auctionsApi.getById(auction.id);
      setEditingAuction(fullAuction);
    } catch {
      // Conserve l'objet courant si getById échoue
    }
  }

  function closeModal() {
    if (submitting) return;
    setModalOpen(false);
    setEditingAuction(null);
    setModalError(null);
  }

  async function handleModalSubmit(
    payload: AuctionCreatePayload | AuctionUpdatePayload,
    auctionId?: number
  ) {
    setSubmitting(true);
    setModalError(null);
    try {
      if (auctionId !== undefined) {
        await auctionsApi.update(auctionId, payload as AuctionUpdatePayload);
        setActionNotice(`${t("AUCTION.EDIT")} #${auctionId} — ${t("COMMON.UPDATE")}`);
      } else {
        await auctionsApi.create(payload as AuctionCreatePayload);
        setActionNotice(`${t("AUCTION.NEW")} — ${t("COMMON.CREATE")}`);
      }
      setModalOpen(false);
      setEditingAuction(null);
      await fetchAuctions(meta.page);
    } catch (err) {
      setModalError(extractErrorMessage(err, t("AUCTION.SAVE_ERROR")));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteAuction(auction: AuctionItem) {
    if (!window.confirm(t("AUCTION.DELETE_CONFIRM", { name: auction.name }))) return;

    setDeletingId(auction.id);
    setPageError(null);
    setActionNotice(null);

    try {
      await auctionsApi.remove(auction.id, true);
      setActionNotice(t("AUCTION.DELETE_SUCCESS", { name: auction.name }));
      await fetchAuctions(meta.page);
    } catch (err) {
      setPageError(extractErrorMessage(err, t("AUCTION.DELETE_ERROR")));
    } finally {
      setDeletingId(null);
    }
  }

  function getOrganizationName(orgId: number): string {
    const found = organizations.find((o) => o.id === orgId);
    return found ? found.name : `${t("AUCTION.ORGANIZATION")} #${orgId}`;
  }

  const colSpan = isOrgScoped ? 6 : 7;

  return (
    <div
      className="panel"
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "0.75rem",
        padding: "1.5rem",
        boxShadow: "0 1px 3px rgba(15, 23, 42, 0.06)",
      }}
    >
      <div
        className="panel-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "1.25rem",
          gap: "1rem",
        }}
      >
        <div>
          <h1 className="panel-title" style={{ margin: 0, fontSize: "1.35rem" }}>
            {t("AUCTION.TITLE")}
          </h1>
          <p style={{ margin: "0.25rem 0 0", color: "#64748b", fontSize: "0.875rem" }}>
            {t("AUCTION.MANAGE_AUCTIONS", { total: meta.total })}
          </p>
        </div>

        <button type="button" className="btn-primary" onClick={openCreateModal}>
          + {t("AUCTION.NEW")}
        </button>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="filters-bar"
        style={{
          display: "flex",
          gap: "0.75rem",
          marginBottom: "1.25rem",
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <input
          type="text"
          className="form-input"
          style={{ flex: 1, minWidth: "220px" }}
          placeholder={`${t("COMMON.SEARCH")} (${t("AUCTION.NAME")}, ${t("AUCTION.SEARCH_PLACEHOLDER")})...`}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        {!isOrgScoped && (
          <select
            className="form-input"
            style={{ width: "220px" }}
            value={selectedOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value ? Number(e.target.value) : "")}
          >
            <option value="">{t("AUCTION.ALL_ORGANIZATIONS")}</option>
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        )}

        <input
          type="text"
          className="form-input"
          style={{ width: "190px" }}
          placeholder={t("AUCTION.TYPE_PLACEHOLDER")}
          value={auctionTypeFilter}
          onChange={(e) => setAuctionTypeFilter(e.target.value)}
        />

        <button type="submit" className="btn-secondary">
          {t("COMMON.FILTER")}
        </button>
      </form>

      {actionNotice && (
        <div
          style={{
            backgroundColor: "#ecfdf5",
            color: "#065f46",
            padding: "0.75rem 1rem",
            borderRadius: "0.5rem",
            marginBottom: "1rem",
            fontSize: "0.875rem",
          }}
        >
          {actionNotice}
        </div>
      )}
      {pageError && <div className="login-error">{pageError}</div>}

      <div className="table-responsive" style={{ overflowX: "auto" }}>
        <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th>{t("AUCTION.NAME")}</th>
              {!isOrgScoped && <th>{t("AUCTION.ORGANIZATION")}</th>}
              <th>{t("AUCTION.TYPE")}</th>
              <th>{t("AUCTION.PRE_OPENING")}</th>
              <th>{t("AUCTION.START")}</th>
              <th>{t("AUCTION.END")}</th>
              <th>{t("COMMON.ACTIONS")}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={colSpan}>{t("COMMON.LOADING")}</td>
              </tr>
            ) : auctions.length === 0 ? (
              <tr>
                <td colSpan={colSpan}>{t("AUCTION.NO_RESULTS")}</td>
              </tr>
            ) : (
              auctions.map((auction) => (
                <tr key={auction.id}>
                  <td>
                    <strong>{auction.name}</strong>
                    {auction.object_type && (
                      <div style={{ fontSize: "0.78rem", color: "#64748b" }}>
                        {auction.object_type}
                      </div>
                    )}
                  </td>
                  {!isOrgScoped && <td>{getOrganizationName(auction.organization_id)}</td>}
                  <td>{formatAuctionType(auction.auction_type)}</td>
                  <td>{formatDateTime(auction.pre_opening_at, dateLocale)}</td>
                  <td>{formatDateTime(auction.start_at, dateLocale)}</td>
                  <td>{formatDateTime(auction.end_at, dateLocale)}</td>
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        type="button"
                        className="btn-secondary btn-icon"
                        onClick={() => openEditModal(auction)}
                        disabled={deletingId === auction.id}
                        title={t("COMMON.EDIT")}
                        aria-label={t("COMMON.EDIT")}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-icon"
                        onClick={() => handleDeleteAuction(auction)}
                        disabled={deletingId === auction.id}
                        title={t("COMMON.DELETE")}
                        aria-label={t("COMMON.DELETE")}
                      >
                        {deletingId === auction.id ? t("COMMON.LOADING") : <Trash2 size={16} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {meta.total_pages > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "0.75rem",
            marginTop: "1.25rem",
          }}
        >
          <button
            type="button"
            className="btn-secondary"
            disabled={meta.page <= 1 || loading}
            onClick={() => fetchAuctions(meta.page - 1)}
          >
            {t("COMMON.PREVIOUS")}
          </button>
          <span style={{ fontSize: "0.875rem", color: "#475569" }}>
            Page {meta.page} / {meta.total_pages}
          </span>
          <button
            type="button"
            className="btn-secondary"
            disabled={meta.page >= meta.total_pages || loading}
            onClick={() => fetchAuctions(meta.page + 1)}
          >
            {t("COMMON.NEXT")}
          </button>
        </div>
      )}

      <AuctionFormModal
        isOpen={modalOpen}
        auction={editingAuction}
        organizations={organizations}
        locations={locations}
        lockedOrganizationId={userOrgId}
        submitting={submitting}
        errorMessage={modalError}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
}