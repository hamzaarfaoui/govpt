export const PROPERTY_STATUS_OPTIONS = [
  { value: "PENDING", label: "PENDING", labelKey: "PROPERTY.STATUS_LABELS.PENDING" },
  { value: "ACTIVE", label: "ACTIVE", labelKey: "PROPERTY.STATUS_LABELS.ACTIVE" },
  { value: "APPROVED", label: "APPROVED", labelKey: "PROPERTY.STATUS_LABELS.APPROVED" },
  { value: "CONFIRMED", label: "CONFIRMED", labelKey: "PROPERTY.STATUS_LABELS.CONFIRMED" },
  { value: "CANCEL", label: "CANCEL", labelKey: "PROPERTY.STATUS_LABELS.CANCEL" },
  { value: "SOLD", label: "SOLD)", labelKey: "PROPERTY.STATUS_LABELS.SOLD" },
] as const;

export const PROPERTY_ORIGIN_DEFAULT = "CSS & MUNICIPALITY";

export interface DesignationTranslate {
  en?: string;
  fr?: string;
}

export interface BatchNumberEntry {
  value: string;
}

export interface RegistrationDivisionOption {
  id: number;
  name: string;
}

export interface PropertyItem {
  id: number;
  organization_id: number;
  auction_id?: number | null;
  location_id?: number | null;
  customer_id?: number | null;
  winner_id?: number | null;
  registration_division_id?: number | null;

  property_number?: string | null;
  registration_number?: string | null;
  slug?: string | null;
  reference?: string | null;
  property_type?: string | null;
  status: string;
  origin?: string | null;

  excerpt?: string | null;
  description?: string | null;
  designation_translate?: DesignationTranslate | null;
  batch_numbers?: BatchNumberEntry[] | null;

  start_at?: string | null;
  end_at?: string | null;
  pre_opening_at?: string | null;

  initial_price?: number | string | null;
  starting_amount?: number | string | null;
  current_amount?: number | string | null;
  reserve_price?: number | string | null;
  sold_price?: number | string | null;
  deposit_amount?: number | string | null;
  buy_now_price?: number | string | null;
  bid_starting_amount?: number | string | null;
  tax_rate?: number | string | null;

  mrc_fees?: number | string | null;
  is_mrc_fees_automatic?: boolean;
  owed_taxes_school_board?: number | string | null;
  owed_taxes_municipality?: number | string | null;
  is_starting_amount_automatic?: boolean;

  acquisition_number?: string | null;
  acquisition_method?: string | null;

  taxable?: boolean;
  active?: boolean;
  is_featured: boolean;
  is_sold: boolean;
  sold_at?: string | null;

  country?: string | null;
  state?: string | null;
  city?: string | null;
  zipcode?: string | null;
  address?: string | null;
  lat?: number | string | null;
  long?: number | string | null;

  specifications?: unknown[] | Record<string, unknown> | null;
  photos?: unknown[] | Record<string, unknown> | null;

  location_ids?: number[];
  contact_ids?: number[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface PropertyListParams {
  page?: number;
  per_page?: number;
  search?: string;
  organization_id?: number;
  auction_id?: number;
  location_id?: number;
  customer_id?: number;
  status?: string;
  property_type?: string;
  is_featured?: boolean;
  is_sold?: boolean;
  sort_by?: string;
  sort_desc?: boolean;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface PropertyListResponse {
  items: PropertyItem[];
  meta?: PaginationMeta;
}

export interface PropertyCreatePayload {
  organization_id: number;
  auction_id?: number | null;
  location_id?: number | null;
  customer_id?: number | null;
  winner_id?: number | null;
  registration_division_id?: number | null;

  property_number: string;
  registration_number?: string | null;
  slug?: string | null;
  reference?: string | null;
  property_type?: string | null;
  status?: string;
  origin?: string | null;

  excerpt?: string | null;
  description?: string | null;
  designation_translate?: DesignationTranslate | null;
  batch_numbers?: BatchNumberEntry[] | null;

  start_at?: string | null;
  end_at?: string | null;
  pre_opening_at?: string | null;

  initial_price?: number | null;
  starting_amount?: number | null;
  current_amount?: number | null;
  reserve_price?: number | null;
  sold_price?: number | null;
  deposit_amount?: number | null;
  buy_now_price?: number | null;
  bid_starting_amount?: number | null;
  tax_rate?: number | null;

  mrc_fees?: number | null;
  is_mrc_fees_automatic?: boolean;
  owed_taxes_school_board?: number | null;
  owed_taxes_municipality?: number | null;
  is_starting_amount_automatic?: boolean;

  acquisition_number?: string | null;
  acquisition_method?: string | null;

  taxable?: boolean;
  active?: boolean;
  is_featured?: boolean;
  is_sold?: boolean;
  sold_at?: string | null;

  country?: string | null;
  state?: string | null;
  city?: string | null;
  zipcode?: string | null;
  address?: string | null;
  lat?: number | null;
  long?: number | null;

  location_ids?: number[];
  contact_ids?: number[];
}

export type PropertyUpdatePayload = Partial<PropertyCreatePayload>;