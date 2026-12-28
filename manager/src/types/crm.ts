export type CrmActivityType = "CALL" | "EMAIL" | "FOLLOW_UP" | "NOTE";

export type CrmPipelineStage = "NEW" | "IN_REVIEW" | "VALIDATED" | "MIGRATED";

export interface CrmOrganizationOption {
  id: number;
  name: string;
}

export interface CrmAuctionOption {
  id: number;
  name: string;
}

export interface CrmContactOption {
  id: number;
  company_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  adress?: string | null;
  city?: string | null;
  state?: string | null;
  zipcode?: string | null;
  country?: string | null;
}

export interface CrmPropertyOption {
  id: number;
  property_number?: string | number | null;
  adress?: string | null;
  city?: string | null;
  state?: string | null;
  zipcode?: string | null;
  country?: string | null;
}

export interface CrmFormOptionsResponse {
  auctions: CrmAuctionOption[];
  contacts: CrmContactOption[];
  properties: CrmPropertyOption[];
}

export interface CrmActivityUserSummary {
  id?: number;
  firstname?: string | null;
  lastname?: string | null;
  email?: string | null;
}

export interface CrmActivity {
  id: number;
  organization_id: number;
  organization_name?: string | null;
  property_id: number | null;
  property_label?: string | null;
  contact_id: number | null;
  contact_label?: string | null;
  created_by: number | null;
  created_by_name?: string | null;
  creator_name?: string | null;
  created_by_user?: CrmActivityUserSummary | null;
  activity_type: CrmActivityType | string;
  pipeline_stage: CrmPipelineStage | string;
  summary: string;
  next_action_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  deleted_at?: string | null;
}

export interface CrmActivityCreatePayload {
  organization_id: number;
  property_id?: number | null;
  contact_id?: number | null;
  activity_type?: CrmActivityType;
  pipeline_stage?: CrmPipelineStage;
  summary: string;
  next_action_at?: string | null;
}

export interface CrmActivityUpdatePayload {
  activity_type?: CrmActivityType;
  pipeline_stage?: CrmPipelineStage;
  summary?: string;
  next_action_at?: string | null;
}

export interface CrmStageCounts {
  NEW: number;
  IN_REVIEW: number;
  VALIDATED: number;
  MIGRATED: number;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface CrmActivitiesListResponse {
  items: CrmActivity[];
  stage_counts: CrmStageCounts;
  meta: PaginationMeta;
}

export interface CrmActivitiesQueryParams {
  organization_id?: number;
  property_id?: number;
  contact_id?: number;
  activity_type?: CrmActivityType | string;
  pipeline_stage?: CrmPipelineStage | string;
  search?: string;
  page?: number;
  per_page?: number;
}