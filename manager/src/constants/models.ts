export const MODELS = {
  USERS: "USERS",
  ORGANIZATIONS: "ORGANIZATIONS",
  ROLES: "ROLES",
  LOCATIONS: "LOCATIONS",
  AUCTIONS: "AUCTIONS",
  PROPERTIES: "PROPERTIES",
  CONTACTS: "CONTACTS",
  CRM: "CRM",
} as const;

export type ModelKey = (typeof MODELS)[keyof typeof MODELS];

export const MODEL_LIST: ModelKey[] = Object.values(MODELS);

export default MODELS;