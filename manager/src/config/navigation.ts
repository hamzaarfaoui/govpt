import { PERMISSIONS, type PermissionKey } from "./rbac";

export interface NavItem {
  key: string;
  labelKey: string;
  label: string;
  path: string;
  requiredPermissions?: PermissionKey[];
  comingSoon?: boolean;
}

export const SIDEBAR_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    labelKey: "COMMON.DASHBOARD",
    label: "Dashboard",
    path: "/dashboard",
  },
  {
    key: "users",
    labelKey: "USER.TITLE",
    label: "Users",
    path: "/users",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_USERS],
  },
  {
    key: "properties",
    labelKey: "PROPERTY.TITLE",
    label: "Properties",
    path: "/properties",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_PROPERTIES],
  },
  {
    key: "auctions",
    labelKey: "AUCTION.TITLE",
    label: "Auctions",
    path: "/auctions",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_AUCTIONS],
  },
  {
    key: "locations",
    labelKey: "LOCATION.TITLE",
    label: "Locations",
    path: "/locations",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_LOCATIONS],
  },
  {
    key: "organizations",
    labelKey: "ORGANIZATION.TITLE",
    label: "Organizations",
    path: "/organizations",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_ORGANIZATIONS],
  },
  {
    key: "contacts",
    labelKey: "CONTACT.TITLE",
    label: "Contacts",
    path: "/contacts",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_CONTACTS],
  },
  {
    key: "roles",
    labelKey: "ROLE.TITLE",
    label: "Roles & Permissions",
    path: "/roles",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_ROLES],
  },
  {
    key: "crm",
    labelKey: "CRM.TITLE",
    label: "CRM",
    path: "/crm",
    requiredPermissions: [PERMISSIONS.VIEW_MODULE_CRM],
  },
];