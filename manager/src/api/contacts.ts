import { apiRequest } from "./client";
import type {
  ContactCreatePayload,
  ContactItem,
  ContactListParams,
  ContactListResponse,
  ContactUpdatePayload,
} from "../types/contact";

function buildQuery(params: ContactListParams = {}): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.per_page) searchParams.set("per_page", String(params.per_page));
  if (params.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }
  if (params.organization_id !== undefined) {
    searchParams.set("organization_id", String(params.organization_id));
  }
  if (params.label_id !== undefined) {
    searchParams.set("label_id", String(params.label_id));
  }
  if (params.constitutive_law_id !== undefined) {
    searchParams.set("constitutive_law_id", String(params.constitutive_law_id));
  }
  if (params.uncollected_taxes !== undefined) {
    searchParams.set("uncollected_taxes", String(params.uncollected_taxes));
  }
  if (params.city && params.city.trim()) {
    searchParams.set("city", params.city.trim());
  }
  if (params.sort_by) searchParams.set("sort_by", params.sort_by);
  if (params.sort_desc !== undefined) searchParams.set("sort_desc", String(params.sort_desc));

  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

function sanitizeContactPayload<T extends ContactCreatePayload | ContactUpdatePayload>(
  payload: T
): Omit<T, "location_ids"> {
  const { location_ids: _ignoredLocations, ...backendPayload } = payload;
  return backendPayload;
}

export const contactsApi = {
  async list(params: ContactListParams = {}): Promise<ContactListResponse> {
    const res = await apiRequest<ContactItem[] | ContactListResponse>(
      `/contacts${buildQuery(params)}`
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

  getById(id: number): Promise<ContactItem> {
    return apiRequest<ContactItem>(`/contacts/${id}`);
  },

  create(
    payload: ContactCreatePayload,
    allowDuplicate = false
  ): Promise<ContactItem> {
    const query = allowDuplicate ? "?allow_duplicate=true" : "";
    return apiRequest<ContactItem>(`/contacts${query}`, {
      method: "POST",
      body: JSON.stringify(sanitizeContactPayload(payload)),
    });
  },

  update(id: number, payload: ContactUpdatePayload): Promise<ContactItem> {
    return apiRequest<ContactItem>(`/contacts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(sanitizeContactPayload(payload)),
    });
  },

  remove(id: number, soft = true): Promise<{ deleted?: boolean; id?: number } | void> {
    return apiRequest(`/contacts/${id}?soft=${String(soft)}`, {
      method: "DELETE",
    });
  },
};