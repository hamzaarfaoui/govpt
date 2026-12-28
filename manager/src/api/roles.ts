import { apiRequest } from "./client";
import type {
  RoleCreatePayload,
  RoleItem,
  RoleListParams,
  RoleListResponse,
  RoleUpdatePayload,
} from "../types/role";

export interface RoleOptionItem {
  id: number;
  name: string;
}

function buildQuery(params: RoleListParams = {}): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.per_page) searchParams.set("per_page", String(params.per_page));
  if (params.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }
  if (params.organization_id !== undefined && params.organization_id !== null) {
    searchParams.set("organization_id", String(params.organization_id));
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const rolesApi = {
  async listOptions(organizationId?: number): Promise<RoleOptionItem[]> {
    const qs =
      organizationId !== undefined && organizationId !== null
        ? `?organization_id=${encodeURIComponent(String(organizationId))}`
        : "";
    return apiRequest<RoleOptionItem[]>(`/roles/options${qs}`);
  },

  async list(params: RoleListParams = {}): Promise<RoleListResponse> {
    const res = await apiRequest<RoleItem[] | RoleListResponse>(`/roles${buildQuery(params)}`);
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

  async listByOrganization(organizationId: number): Promise<RoleItem[]> {
    const res = await this.list({
      organization_id: organizationId,
      page: 1,
      per_page: 100,
    });
    return res.items ?? [];
  },

  getById(id: number): Promise<RoleItem> {
    return apiRequest<RoleItem>(`/roles/${id}`);
  },

  create(payload: RoleCreatePayload): Promise<RoleItem> {
    return apiRequest<RoleItem>("/roles", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: number, payload: RoleUpdatePayload): Promise<RoleItem> {
    return apiRequest<RoleItem>(`/roles/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  remove(id: number, force = false): Promise<{ deleted: boolean; id: number }> {
    const query = force ? "?force=true" : "";
    return apiRequest<{ deleted: boolean; id: number }>(`/roles/${id}${query}`, {
      method: "DELETE",
    });
  },
};