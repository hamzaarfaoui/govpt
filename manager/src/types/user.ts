export interface RoleSummary {
  id: number;
  name: string;
  guard_name: string;
  system: boolean;
}

export interface UserItem {
  id: number;
  active: boolean;
  firstname: string | null;
  lastname: string | null;
  email: string;
  phone: string | null;
  locale: string;
  is_staff: boolean;
  organization_id: number | null;
  reseller_id: number | null;
  restrict_to_locations: boolean;
  job_title: string | null;
  company_name: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  zipcode: string | null;
  date_of_birth: string | null;
  created_at: string | null;
  updated_at: string | null;
  roles: RoleSummary[];
  permissions: string[];
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages?: number;
}

export interface PaginatedUsersResponse {
  items: UserItem[];
  meta: PaginationMeta;
}

export interface UserListParams {
  page?: number;
  per_page?: number;
  search?: string;
  active?: boolean | "";
  organization_id?: number | "";
  role_id?: number | "";
  reseller_id?: number | "";
  sort_by?: string;
  sort_desc?: boolean;
}

export interface UserCreatePayload {
  email: string;
  password: string;
  firstname?: string | null;
  lastname?: string | null;
  phone?: string | null;
  locale?: string;
  active?: boolean;
  is_staff?: boolean;
  organization_id?: number | null;
  reseller_id?: number | null;
  restrict_to_locations?: boolean;
  job_title?: string | null;
  company_name?: string | null;
  role_ids?: number[];
}

export interface UserUpdatePayload {
  email?: string;
  password?: string;
  firstname?: string | null;
  lastname?: string | null;
  phone?: string | null;
  locale?: string;
  active?: boolean;
  is_staff?: boolean;
  organization_id?: number | null;
  reseller_id?: number | null;
  restrict_to_locations?: boolean;
  job_title?: string | null;
  company_name?: string | null;
  role_ids?: number[];
}