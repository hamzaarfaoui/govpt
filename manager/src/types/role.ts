export interface RoleItem {
  id: number;
  name: string;
  guard_name?: string;
  excerpt?: string | null;
  organization_id?: number | null;
  reseller_id?: number | null;
  system?: boolean;
  permission_ids?: number[];
  permissions?: Array<{ id: number; name: string }>;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RoleListParams {
  page?: number;
  per_page?: number;
  search?: string;
  organization_id?: number;
}

export interface RoleListResponse {
  items: RoleItem[];
  meta?: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export interface RoleCreatePayload {
  name: string;
  guard_name?: string;
  excerpt?: string | null;
  organization_id?: number | null;
  reseller_id?: number | null;
  system?: boolean;
  permission_ids?: number[];
}

export type RoleUpdatePayload = Partial<RoleCreatePayload>;