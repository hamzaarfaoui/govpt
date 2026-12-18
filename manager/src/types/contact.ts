export interface ContactItem {
  id: number;
  organization_id: number;
  company_name?: string | null;
  title?: string | null;
  firstname?: string | null;
  lastname?: string | null;
  email?: string | null;
  phone?: string | null;

  country?: string | null;
  state?: string | null;
  city?: string | null;
  zipcode?: string | null;
  address?: string | null;

  birthday?: string | null;
  excerpt?: string | null;

  contactable_type?: string | null;
  contactable_id?: number | null;

  phone_extension?: string | null;
  other_phones?: unknown[] | Record<string, unknown> | null;
  phone_type?: string | null;

  label_id?: number | null;
  constitutive_law_id?: number | null;

  taxes?: unknown[] | Record<string, unknown> | null;
  uncollected_taxes: boolean;

  location_ids?: number[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ContactListParams {
  page?: number;
  per_page?: number;
  search?: string;
  organization_id?: number;
  label_id?: number;
  constitutive_law_id?: number;
  uncollected_taxes?: boolean;
  city?: string;
  sort_by?: string;
  sort_desc?: boolean;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface ContactListResponse {
  items: ContactItem[];
  meta?: PaginationMeta;
}

export interface ContactCreatePayload {
  organization_id: number;
  company_name?: string | null;
  title?: string | null;
  firstname?: string | null;
  lastname?: string | null;
  email?: string | null;
  phone?: string | null;

  country?: string | null;
  state?: string | null;
  city?: string | null;
  zipcode?: string | null;
  address?: string | null;

  birthday?: string | null;
  excerpt?: string | null;

  contactable_type?: string | null;
  contactable_id?: number | null;

  phone_extension?: string | null;
  other_phones?: unknown[] | Record<string, unknown> | null;
  phone_type?: string | null;

  label_id?: number | null;
  constitutive_law_id?: number | null;

  taxes?: unknown[] | Record<string, unknown> | null;
  uncollected_taxes?: boolean;

  location_ids?: number[];
}

export type ContactUpdatePayload = Partial<ContactCreatePayload>;