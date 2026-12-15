import { apiRequest } from "./client";
import type {
  PropertyCreatePayload,
  PropertyItem,
  PropertyListParams,
  PropertyListResponse,
  PropertyUpdatePayload,
  RegistrationDivisionOption,
} from "../types/property";

function buildQuery(params: PropertyListParams = {}): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.per_page) searchParams.set("per_page", String(params.per_page));
  if (params.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }
  if (params.organization_id !== undefined) {
    searchParams.set("organization_id", String(params.organization_id));
  }
  if (params.auction_id !== undefined) {
    searchParams.set("auction_id", String(params.auction_id));
  }
  if (params.location_id !== undefined) {
    searchParams.set("location_id", String(params.location_id));
  }
  if (params.customer_id !== undefined) {
    searchParams.set("customer_id", String(params.customer_id));
  }
  if (params.status && params.status.trim()) {
    searchParams.set("status", params.status.trim());
  }
  if (params.property_type && params.property_type.trim()) {
    searchParams.set("property_type", params.property_type.trim());
  }
  if (params.is_featured !== undefined) {
    searchParams.set("is_featured", String(params.is_featured));
  }
  if (params.is_sold !== undefined) {
    searchParams.set("is_sold", String(params.is_sold));
  }
  if (params.sort_by) searchParams.set("sort_by", params.sort_by);
  if (params.sort_desc !== undefined) searchParams.set("sort_desc", String(params.sort_desc));

  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const propertiesApi = {
  async list(params: PropertyListParams = {}): Promise<PropertyListResponse> {
    const res = await apiRequest<PropertyItem[] | PropertyListResponse>(
      `/properties${buildQuery(params)}`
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

  getById(id: number): Promise<PropertyItem> {
    return apiRequest<PropertyItem>(`/properties/${id}`);
  },

  create(payload: PropertyCreatePayload): Promise<PropertyItem> {
    return apiRequest<PropertyItem>("/properties", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(id: number, payload: PropertyUpdatePayload): Promise<PropertyItem> {
    return apiRequest<PropertyItem>(`/properties/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  remove(id: number, soft = true): Promise<{ deleted?: boolean; id?: number } | void> {
    return apiRequest(`/properties/${id}?soft=${String(soft)}`, {
      method: "DELETE",
    });
  },

  listRegistrationDivisions(): Promise<RegistrationDivisionOption[]> {
    return apiRequest<RegistrationDivisionOption[]>("/properties/registration-divisions");
  },
};