import { apiRequest } from "./client";
import type {
  CrmActivitiesListResponse,
  CrmActivitiesQueryParams,
  CrmActivity,
  CrmActivityCreatePayload,
  CrmActivityUpdatePayload,
  CrmAuctionOption,
  CrmContactOption,
  CrmFormOptionsResponse,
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

export interface CrmFormOptionsQueryParams {
  organization_id: number;
  auction_id?: number;
  contact_search?: string;
  property_search?: string;
  limit?: number;
}

export const crmApi = {
  list(params: CrmActivitiesQueryParams = {}): Promise<CrmActivitiesListResponse> {
    return apiRequest<CrmActivitiesListResponse>(`/crm/activities${buildQuery(params)}`);
  },

  async getFormOptions(params: CrmFormOptionsQueryParams): Promise<CrmFormOptionsResponse> {
    const query = new URLSearchParams({
      organization_id: String(params.organization_id),
      limit: String(params.limit ?? 20),
    });
    if (params.auction_id !== undefined) {
      query.set("auction_id", String(params.auction_id));
    }
    if (params.contact_search && params.contact_search.trim()) {
      query.set("contact_search", params.contact_search.trim());
    }
    if (params.property_search && params.property_search.trim()) {
      query.set("property_search", params.property_search.trim());
    }

    const raw = await apiRequest<{
      auctions?: Array<Record<string, unknown>>;
      contacts?: Array<Record<string, unknown>>;
      properties?: Array<Record<string, unknown>>;
    }>(`/crm/form-options?${query.toString()}`);

    const auctions: CrmAuctionOption[] = (raw.auctions ?? []).map((a) => ({
      id: Number(a.id),
      name: String(a.name ?? a.title ?? ""),
    }));

    const contacts: CrmContactOption[] = (raw.contacts ?? []).map((c) => ({
      id: Number(c.id),
      company_name: (c.company_name as string | null | undefined) ?? null,
      first_name: (c.first_name ?? c.firstname ?? null) as string | null,
      last_name: (c.last_name ?? c.lastname ?? null) as string | null,
      email: (c.email as string | null | undefined) ?? null,
      adress: (c.adress ?? c.address ?? null) as string | null,
      city: (c.city as string | null | undefined) ?? null,
      state: (c.state as string | null | undefined) ?? null,
      zipcode: (c.zipcode as string | null | undefined) ?? null,
      country: (c.country as string | null | undefined) ?? null,
    }));

    const properties: CrmPropertyOption[] = (raw.properties ?? []).map((p) => ({
      id: Number(p.id),
      property_number: (p.property_number ?? p.number ?? null) as string | number | null,
      adress: (p.adress ?? p.address ?? null) as string | null,
      city: (p.city as string | null | undefined) ?? null,
      state: (p.state as string | null | undefined) ?? null,
      zipcode: (p.zipcode as string | null | undefined) ?? null,
      country: (p.country as string | null | undefined) ?? null,
    }));

    return { auctions, contacts, properties };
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
      email: (raw.email as string | null | undefined) ?? null,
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