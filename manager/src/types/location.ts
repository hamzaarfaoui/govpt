export interface LocationItem {
  id: number;
  name: string;
  excerpt?: string | null;
  organization_id: number;
  manager_id?: number | null;
  is_municipal?: boolean | null;
  location_code?: string | null;
  unorganized_territory?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface LocationListParams {
  page?: number;
  per_page?: number;
  search?: string;
  organization_id?: number;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface LocationListResponse {
  items: LocationItem[];
  meta?: PaginationMeta;
}

export interface LocationCreatePayload {
  name: string;
  excerpt?: string | null;
  organization_id: number;
  manager_id?: number | null;
  is_municipal?: boolean;
  location_code?: string | null;
  unorganized_territory?: boolean;
}

export interface LocationUpdatePayload {
  name?: string;
  excerpt?: string | null;
  organization_id?: number;
  manager_id?: number | null;
  is_municipal?: boolean;
  location_code?: string | null;
  unorganized_territory?: boolean;
}