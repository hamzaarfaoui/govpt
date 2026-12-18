export interface ImportErrorItem {
  name: string;
  error: string;
}

export interface PropertyImportResponse {
  dry_run: boolean;
  contactsAdded: number;
  contactsUpdated: number;
  propertiesAdded: number;
  propertiesUpdated: number;
  contactEmtyAddress: number;
  contactIncorrectAddress: number;
  errors: ImportErrorItem[];
  meta: Record<string, unknown>;
}

export interface ImportPropertiesRequest {
  file: File;
  auction_id: number;
  organization_id?: number;
  delimiter?: string;
  column_mapping?: Record<string, string>;
  use_default_address?: boolean;
  dry_run?: boolean;
}