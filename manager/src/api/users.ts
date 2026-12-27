import { apiRequest } from "./client";
import type {
  PaginatedUsersResponse,
  UserCreatePayload,
  UserItem,
  UserListParams,
  UserUpdatePayload,
} from "../types/user";

function buildUsersQuery(params: UserListParams): string {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.per_page) query.set("per_page", String(params.per_page));
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.active !== "" && params.active !== undefined) {
    query.set("active", String(params.active));
  }
  if (params.organization_id !== "" && params.organization_id !== undefined) {
    query.set("organization_id", String(params.organization_id));
  }
  if (params.role_id !== "" && params.role_id !== undefined) {
    query.set("role_id", String(params.role_id));
  }
  if (params.reseller_id !== "" && params.reseller_id !== undefined) {
    query.set("reseller_id", String(params.reseller_id));
  }
  if (params.sort_by) query.set("sort_by", params.sort_by);
  if (params.sort_desc !== undefined) query.set("sort_desc", String(params.sort_desc));
  const qs = query.toString();
  return qs ? `?${qs}` : "";
}

export const usersApi = {
  list(params: UserListParams = {}): Promise<PaginatedUsersResponse> {
    return apiRequest<PaginatedUsersResponse>(`/users${buildUsersQuery(params)}`);
  },

  getById(userId: number): Promise<UserItem> {
    return apiRequest<UserItem>(`/users/${userId}`);
  },

  create(payload: UserCreatePayload): Promise<UserItem> {
    return apiRequest<UserItem>("/users", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  update(userId: number, payload: UserUpdatePayload): Promise<UserItem> {
    return apiRequest<UserItem>(`/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  delete(userId: number, soft = true): Promise<{ message?: string }> {
    return apiRequest<{ message?: string }>(`/users/${userId}?soft=${soft}`, {
      method: "DELETE",
    });
  },
};