import { apiRequest } from "./client";
import type {
  CrmActivitiesListResponse,
  CrmActivitiesQueryParams,
  CrmActivity,
  CrmActivityCreatePayload,
  CrmActivityUpdatePayload,
  CrmAuctionOption,
  CrmContactOption,
  CrmOrganizationOption,
  CrmPropertyOption,
} from "../types/crm";

interface PaginatedLike<T> {
  items?: T[];
}

function extractItems<T>(res: T[] | PaginatedLike<T>): T[] {
  if (Array.isArray(res)) return res;
  return Array.isArray(res?.items) ? res.items : [];
}

function buildQuery(params: CrmActivitiesQueryParams = {}): string {
  const searchParams = new URLSearchParams();
  if (params.page !== undefined) searchParams.set("page", String(params.page));
  if (params.per_page !== undefined) searchParams.set("per_page", String(params.per_page));
  if (params.organization_id !== undefined) {
    searchParams.set("organization_id", String(params.organization_id));
  }
  if (params.property_id !== undefined) {
    searchParams.set("property_id", String(params.property_id));
  }
  if (params.contact_id !== undefined) {
    searchParams.set("contact_id", String(params.contact_id));
  }
  if (params.activity_type && params.activity_type.trim()) {
    searchParams.set("activity_type", params.activity_type.trim());
  }
  if (params.pipeline_stage && params.pipeline_stage.trim()) {
    searchParams.set("pipeline_stage", params.pipeline_stage.trim());
  }
  if (params.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }

  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const crmApi = {
  list(params: CrmActivitiesQueryParams = {}): Promise<CrmActivitiesListResponse> {
    return apiRequest<CrmActivitiesListResponse>(`/crm/activities${buildQuery(params)}`);
  },

  create(payload: CrmActivityCreatePayload): Promise<CrmActivity> {
    return apiRequest<CrmActivity>("/crm/activities", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(activityId: number, payload: CrmActivityUpdatePayload): Promise<CrmActivity> {
    return apiRequest<CrmActivity>(`/crm/activities/${activityId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  remove(activityId: number, soft = true): Promise<{ deleted?: boolean; id?: number } | void> {
    return apiRequest(`/crm/activities/${activityId}?soft=${String(soft)}`, {
      method: "DELETE",
    });
  },

  // Chargement à la demande : uniquement les champs nécessaires
  async listOrganizations(): Promise<CrmOrganizationOption[]> {
    const res = await apiRequest<Array<Record<string, unknown>> | PaginatedLike<Record<string, unknown>>>(
      "/organizations?per_page=100"
    );
    return extractItems(res).map((raw) => ({
      id: Number(raw.id),
      name: String(raw.name ?? ""),
    }));
  },

  async listAuctionsByOrganization(organizationId: number): Promise<CrmAuctionOption[]> {
    const res = await apiRequest<Array<Record<string, unknown>> | PaginatedLike<Record<string, unknown>>>(
      `/auctions?organization_id=${organizationId}&per_page=100`
    );
    return extractItems(res).map((raw) => ({
      id: Number(raw.id),
      name: String(raw.name ?? raw.title ?? ""),
    }));
  },

  async listContactsByOrganization(
    organizationId: number,
    search = "",
    limit = 10
  ): Promise<CrmContactOption[]> {
    const params = new URLSearchParams({
      organization_id: String(organizationId),
      page: "1",
      per_page: String(limit),
    });
    if (search.trim()) {
      params.set("search", search.trim());
    }
    const res = await apiRequest<Array<Record<string, unknown>> | PaginatedLike<Record<string, unknown>>>(
      `/contacts?${params.toString()}`
    );
    return extractItems(res).map((raw) => ({
      id: Number(raw.id),
      company_name: (raw.company_name as string | null | undefined) ?? null,
      first_name: (raw.first_name ?? raw.firstname ?? null) as string | null,
      last_name: (raw.last_name ?? raw.lastname ?? null) as string | null,
      adress: (raw.adress ?? raw.address ?? null) as string | null,
      city: (raw.city as string | null | undefined) ?? null,
      state: (raw.state as string | null | undefined) ?? null,
      zipcode: (raw.zipcode as string | null | undefined) ?? null,
      country: (raw.country as string | null | undefined) ?? null,
    }));
  },

  async listPropertiesByAuction(
    auctionId: number,
    search = "",
    limit = 10
  ): Promise<CrmPropertyOption[]> {
    const params = new URLSearchParams({
      auction_id: String(auctionId),
      page: "1",
      per_page: String(limit),
    });
    if (search.trim()) {
      params.set("search", search.trim());
    }
    const res = await apiRequest<Array<Record<string, unknown>> | PaginatedLike<Record<string, unknown>>>(
      `/properties?${params.toString()}`
    );
    return extractItems(res).map((raw) => ({
      id: Number(raw.id),
      property_number: (raw.property_number ?? raw.number ?? null) as string | number | null,
      adress: (raw.adress ?? raw.address ?? null) as string | null,
      city: (raw.city as string | null | undefined) ?? null,
      state: (raw.state as string | null | undefined) ?? null,
      zipcode: (raw.zipcode as string | null | undefined) ?? null,
      country: (raw.country as string | null | undefined) ?? null,
    }));
  },
};