import { apiRequest } from "./client";
import type {
  AuctionCreatePayload,
  AuctionItem,
  AuctionListParams,
  AuctionListResponse,
  AuctionUpdatePayload,
} from "../types/auction";

function buildQuery(params: AuctionListParams = {}): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.per_page) searchParams.set("per_page", String(params.per_page));
  if (params.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }
  if (params.organization_id !== undefined) {
    searchParams.set("organization_id", String(params.organization_id));
  }
  if (params.auction_type && params.auction_type.trim()) {
    searchParams.set("auction_type", params.auction_type.trim());
  }
  if (params.object_type && params.object_type.trim()) {
    searchParams.set("object_type", params.object_type.trim());
  }
  if (params.sort_by) searchParams.set("sort_by", params.sort_by);
  if (params.sort_desc !== undefined) searchParams.set("sort_desc", String(params.sort_desc));

  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const auctionsApi = {
  async list(params: AuctionListParams = {}): Promise<AuctionListResponse> {
    const res = await apiRequest<AuctionItem[] | AuctionListResponse>(
      `/auctions${buildQuery(params)}`
    );
    if (Array.isArray(res)) {
      return {
        items: res,
        meta: {
          page: params.page ?? 1,
          per_page: params.per_page ?? res.length,
          total: res.length,
          total_pages: 1,
        },
      };
    }
    return res;
  },

  getById(id: number): Promise<AuctionItem> {
    return apiRequest<AuctionItem>(`/auctions/${id}`);
  },

  create(payload: AuctionCreatePayload): Promise<AuctionItem> {
    return apiRequest<AuctionItem>("/auctions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: number, payload: AuctionUpdatePayload): Promise<AuctionItem> {
    return apiRequest<AuctionItem>(`/auctions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  remove(id: number, soft = true): Promise<{ deleted?: boolean; id?: number } | void> {
    return apiRequest(`/auctions/${id}?soft=${String(soft)}`, {
      method: "DELETE",
    });
  },
};