import { apiRequest } from "./client";

export interface PermissionItem {
  id: number;
  name: string;
  key: string,
  guard_name?: string;
  group?: string | null;
  excerpt?: string | null;
}

interface PaginatedPermissionsResponse {
  items: PermissionItem[];
}

export const permissionsApi = {
  async listAll(): Promise<PermissionItem[]> {
    const searchParams = new URLSearchParams({
      page: "1",
      per_page: "500",
    });

    const res = await apiRequest<PermissionItem[] | PaginatedPermissionsResponse>(
      `/roles/permissions?${searchParams.toString()}`
    );

    return Array.isArray(res) ? res : res.items ?? [];
  },
};