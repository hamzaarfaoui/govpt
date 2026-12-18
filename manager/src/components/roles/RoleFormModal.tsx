import { useEffect, useState, type FormEvent } from "react";
import { organizationsApi } from "../../api/organizations";
import { permissionsApi, type PermissionItem } from "../../api/permissions";
import { MODEL_LIST } from "../../constants/models";
import { useI18n } from "../../i18n";
import type { OrganizationItem } from "../../types/organization";
import type { RoleCreatePayload, RoleItem, RoleUpdatePayload } from "../../types/role";

interface RoleFormModalProps {
  isOpen: boolean;
  role: RoleItem | null; // null = création, RoleItem = édition
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: RoleCreatePayload | RoleUpdatePayload, roleId?: number) => Promise<void>;
}

type PermissionsModelState = Record<number, { checked: boolean }>;

export function RoleFormModal({
  isOpen,
  role,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: RoleFormModalProps) {
  const { t } = useI18n();
  const isEdit = Boolean(role);

  const [name, setName] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [permissionsModel, setPermissionsModel] = useState<PermissionsModelState>({});

  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);
  const [permissionsList, setPermissionsList] = useState<PermissionItem[]>([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    setLoadingOrgs(true);
    organizationsApi
      .listOptions()
      .then((list) => {
        if (!cancelled) setOrganizations(list);
      })
      .catch(() => {
        if (!cancelled) setOrganizations([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrgs(false);
      });

    setLoadingPermissions(true);
    permissionsApi
      .listAll()
      .then((list) => {
        if (!cancelled) setPermissionsList(list);
      })
      .catch(() => {
        if (!cancelled) setPermissionsList([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingPermissions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const selectedIds = new Set<number>(
      role
        ? Array.isArray(role.permissions)
          ? role.permissions.map((p) => p.id)
          : role.permission_ids ?? []
        : []
    );

    const nextModel: PermissionsModelState = {};
    for (const perm of permissionsList) {
      nextModel[perm.id] = { checked: selectedIds.has(perm.id) };
    }
    setPermissionsModel(nextModel);

    if (role) {
      setName(role.name);
      setExcerpt(role.excerpt ?? "");
      setOrganizationId(role.organization_id ?? "");
    } else {
      setName("");
      setExcerpt("");
      setOrganizationId("");
    }
  }, [isOpen, role, permissionsList]);

  if (!isOpen) return null;

  function handlePermissionChange(permId: number, checked: boolean) {
    setPermissionsModel((prev) => ({
      ...prev,
      [permId]: { checked },
    }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const selectedPermissionIds = Object.entries(permissionsModel)
      .filter(([, entry]) => entry?.checked)
      .map(([id]) => Number(id));

    const baseFields = {
      name: name.trim(),
      excerpt: excerpt.trim() || null,
      permission_ids: selectedPermissionIds,
    };

    if (isEdit && role) {
      const updatePayload: RoleUpdatePayload = {
        ...baseFields,
      };
      await onSubmit(updatePayload, role.id);
    } else {
      const createPayload: RoleCreatePayload = {
        ...baseFields,
        guard_name: "api",
        organization_id: organizationId === "" ? null : Number(organizationId),
        reseller_id: 3,
      };
      await onSubmit(createPayload);
    }
  }

  const lockedOrganizationLabel =
    organizations.find((o) => o.id === Number(organizationId))?.name ||
    (organizationId ? `Organisation #${organizationId}` : t("ROLE.GLOBAL_SYSTEM"));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="panel-title">
            {isEdit ? `${t("ROLE.EDIT")} #${role?.id}` : t("ROLE.NEW")}
          </h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {errorMessage && <div className="login-error">{errorMessage}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="role-name">{t("ROLE.NAME")} *</label>
              <input
                id="role-name"
                className="form-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="role-organization">
                {t("ROLE.ORGANIZATION")} {!isEdit && "*"}
              </label>
              {isEdit ? (
                <input
                  id="role-organization"
                  className="form-input"
                  type="text"
                  value={lockedOrganizationLabel}
                  disabled
                  readOnly
                />
              ) : (
                <select
                  id="role-organization"
                  className="form-input"
                  required
                  value={organizationId}
                  onChange={(e) => setOrganizationId(e.target.value ? Number(e.target.value) : "")}
                  disabled={loadingOrgs}
                >
                  <option value="">
                    {loadingOrgs
                      ? t("COMMON.LOADING")
                      : `-- ${t("ROLE.ORGANIZATION")} --`}
                  </option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="role-excerpt">{t("ROLE.EXCERPT")}</label>
            <input
              id="role-excerpt"
              className="form-input"
              type="text"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
            />
          </div>

          <div className="form-wrapper full permissions">
            <h2 className="panel-title">{`${t("COMMON.PERMISSIONS")} (*)`}</h2>

            {loadingPermissions ? (
              <p className="form-hint">{t("COMMON.LOADING")}</p>
            ) : (
              MODEL_LIST.map((model) => {
                const matchingPermissions = permissionsList.filter((perm) => {
                  const p = perm as PermissionItem & { key?: string };
                  const code = p.key ?? p.name;
                  return code.toUpperCase().includes(model) && Boolean(permissionsModel[p.id]);
                });

                if (matchingPermissions.length === 0) return null;

                return (
                  <div key={model} className="form-group">
                    <h3 className="form-label">{t(`COMMON.${model}`)}</h3>
                    <div className="form-checks">
                      {matchingPermissions.map((perm) => {
                        const p = perm as PermissionItem & { key?: string };
                        const code = p.key ?? p.name;
                        return (
                          <label key={p.id} className="check-label">
                            <input
                              type="checkbox"
                              checked={Boolean(permissionsModel[p.id]?.checked)}
                              onChange={(e) => handlePermissionChange(p.id, e.target.checked)}
                            />
                            <span className="form-control-label">
                              {t(`PERMISSIONS.${code}`)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
              {t("COMMON.CANCEL")}
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? t("COMMON.LOADING") : isEdit ? t("COMMON.UPDATE") : t("COMMON.CREATE")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}