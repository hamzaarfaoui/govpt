export interface AuctionItem {
  id: number;
  organization_id: number;
  name: string;
  slug?: string | null;
  excerpt?: string | null;
  auction_type: string;
  object_type: string;

  start_at: string;
  end_at: string;
  activated_timer: boolean;
  pre_opening_at?: string | null;
  extension_time?: number | null;
  delay: number;

  authorized_payments?: unknown[] | Record<string, unknown> | null;

  country?: string | null;
  state?: string | null;
  city?: string | null;
  zipcode?: string | null;
  address?: string | null;
  lat?: number | string | null;
  long?: number | string | null;

  listings_registrations_open_at?: string | null;
  listings_registrations_close_at?: string | null;
  advance_payment?: string | null;
  place?: string | null;
  deposit_required_to_bet_online: boolean;
  is_starting_amount_automatic: boolean;
  delay_between_properties?: number | null;

  manager_ids?: number[];
  location_ids?: number[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AuctionListParams {
  page?: number;
  per_page?: number;
  search?: string;
  organization_id?: number;
  auction_type?: string;
  object_type?: string;
  sort_by?: string;
  sort_desc?: boolean;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface AuctionListResponse {
  items: AuctionItem[];
  meta?: PaginationMeta;
}

export interface AuctionCreatePayload {
  organization_id: number;
  name: string;
  slug?: string | null;
  excerpt?: string | null;
  auction_type: string;
  object_type: string;

  start_at: string;
  end_at: string;
  activated_timer?: boolean;
  pre_opening_at?: string | null;
  extension_time?: number | null;
  delay?: number;

  authorized_payments?: unknown[] | Record<string, unknown> | null;

  country?: string | null;
  state?: string | null;
  city?: string | null;
  zipcode?: string | null;
  address?: string | null;
  lat?: number | null;
  long?: number | null;

  listings_registrations_open_at?: string | null;
  listings_registrations_close_at?: string | null;
  advance_payment?: string | null;
  place?: string | null;
  deposit_required_to_bet_online?: boolean;
  is_starting_amount_automatic?: boolean;
  delay_between_properties?: number | null;

  manager_ids?: number[];
  location_ids?: number[];
}

export const AUCTION_TYPE_OPTIONS = [
  { value: "PHYSIC", label: "Sur place", labelKey: "AUCTION.TYPE_LABELS.PHYSIC" },
  { value: "ONLINE", label: "En ligne", labelKey: "AUCTION.TYPE_LABELS.ONLINE" },
  { value: "HYBRID", label: "Hybride", labelKey: "AUCTION.TYPE_LABELS.HYBRID" },
] as const;

export const AUCTION_OBJECT_TYPE_OPTIONS = [
  { value: "PROPERTY", label: "Propriété", labelKey: "AUCTION.OBJECT_TYPE_LABELS.PROPERTY" },
] as const;

export type AuctionUpdatePayload = Partial<AuctionCreatePayload>;