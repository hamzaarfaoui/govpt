import { apiRequest } from "./client";
import type {
  OrganizationCreatePayload,
  OrganizationItem,
  OrganizationListParams,
  OrganizationListResponse,
  OrganizationUpdatePayload,
} from "../types/organization";

function buildQuery(params: OrganizationListParams = {}): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.per_page) searchParams.set("per_page", String(params.per_page));
  if (params.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const organizationsApi = {
  async list(params: OrganizationListParams = {}): Promise<OrganizationListResponse> {
    const res = await apiRequest<OrganizationItem[] | OrganizationListResponse>(
      `/organizations${buildQuery(params)}`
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

  async listOptions(): Promise<OrganizationItem[]> {
    const res = await this.list({ page: 1, per_page: 100 });
    return res.items ?? [];
  },

  getById(id: number): Promise<OrganizationItem> {
    return apiRequest<OrganizationItem>(`/organizations/${id}`);
  },

  create(payload: OrganizationCreatePayload): Promise<OrganizationItem> {
    return apiRequest<OrganizationItem>("/organizations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: number, payload: OrganizationUpdatePayload): Promise<OrganizationItem> {
    return apiRequest<OrganizationItem>(`/organizations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  remove(id: number): Promise<{ deleted: boolean; id: number }> {
    return apiRequest<{ deleted: boolean; id: number }>(`/organizations/${id}`, {
      method: "DELETE",
    });
  },
};