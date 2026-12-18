export interface OrganizationItem {
  id: number;
  name: string;
  slug?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  reseller_id?: number | null;
  active?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface OrganizationListParams {
  page?: number;
  per_page?: number;
  search?: string;
}

export interface OrganizationListResponse {
  items: OrganizationItem[];
  meta?: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export interface OrganizationCreatePayload {
  name: string;
  slug?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  reseller_id?: number | null;
  active?: boolean;
}

export type OrganizationUpdatePayload = Partial<OrganizationCreatePayload>;