import { PERMISSIONS, type PermissionKey } from "./rbac";

export interface NavItem {
  key: string;
  label: string;
  path: string;
  requiredPermissions?: PermissionKey[];
  comingSoon?: boolean;
}

export const SIDEBAR_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    label: "Tableau de bord",
    path: "/dashboard",
  },
  {
    key: "users",
    label: "Utilisateurs",
    path: "/users",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_USERS],
  },
  {
    key: "properties",
    label: "Properties",
    path: "/properties",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_PROPERTIES],
  },
  {
    key: "auctions",
    label: "Encans",
    path: "/auctions",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_AUCTIONS],
  },
  {
    key: "locations",
    label: "Emplacements",
    path: "/locations",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_LOCATIONS],
  },
  {
    key: "organizations",
    label: "Organisations",
    path: "/organizations",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_ORGANIZATIONS],
  },
  {
    key: "contacts",
    label: "Propriétaires",
    path: "/contacts",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_CONTACTS],
  },
  {
    key: "roles",
    label: "Rôles & Permissions",
    path: "/roles",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_ROLES],
  },
  {
    key: "crm",
    label: "CRM / Suivi",
    path: "/crm",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_CRM],
  },
];