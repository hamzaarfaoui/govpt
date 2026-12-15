import { apiRequest } from "./client";
import type {
  LocationCreatePayload,
  LocationItem,
  LocationListParams,
  LocationListResponse,
  LocationUpdatePayload,
} from "../types/location";

function buildQuery(params: LocationListParams = {}): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.per_page) searchParams.set("per_page", String(params.per_page));
  if (params.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }
  if (params.organization_id !== undefined) {
    searchParams.set("organization_id", String(params.organization_id));
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const locationsApi = {
  async list(params: LocationListParams = {}): Promise<LocationListResponse> {
    const res = await apiRequest<LocationItem[] | LocationListResponse>(
      `/locations${buildQuery(params)}`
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

  getById(id: number): Promise<LocationItem> {
    return apiRequest<LocationItem>(`/locations/${id}`);
  },

  create(payload: LocationCreatePayload): Promise<LocationItem> {
    return apiRequest<LocationItem>("/locations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: number, payload: LocationUpdatePayload): Promise<LocationItem> {
    return apiRequest<LocationItem>(`/locations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  remove(id: number): Promise<{ deleted?: boolean; id?: number } | void> {
    return apiRequest(`/locations/${id}`, {
      method: "DELETE",
    });
  },
};