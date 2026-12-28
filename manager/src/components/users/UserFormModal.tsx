import { useEffect, useState, type FormEvent } from "react";
import { organizationsApi } from "../../api/organizations";
import { rolesApi } from "../../api/roles";
import { useI18n } from "../../i18n";
import type { OrganizationItem } from "../../types/organization";
import type { RoleItem } from "../../types/role";
import type { UserCreatePayload, UserItem, UserUpdatePayload } from "../../types/user";

interface UserFormModalProps {
  isOpen: boolean;
  user: UserItem | null;
  lockedOrganizationId?: number | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: UserCreatePayload | UserUpdatePayload, userId?: number) => Promise<void>;
}

export function UserFormModal({
  isOpen,
  user,
  lockedOrganizationId = null,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: UserFormModalProps) {
  const { t } = useI18n();
  const isEdit = Boolean(user);
  const isOrgLocked = lockedOrganizationId !== null && lockedOrganizationId !== undefined;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [phone, setPhone] = useState("");
  const [locale, setLocale] = useState("fr");
  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [organizationId, setOrganizationId] = useState<number | "">("");
  const [roleId, setRoleId] = useState<number | "">("");
  const [active, setActive] = useState(true);
  const [isStaff, setIsStaff] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (isOrgLocked) {
      setOrganizations([]);
      setLoadingOrgs(false);
      return;
    }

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

    return () => {
      cancelled = true;
    };
  }, [isOpen, isOrgLocked]);

  useEffect(() => {
    if (!isOpen) return;
    setLocalError(null);
    if (user) {
      const userWithRoles = user as UserItem & { roles?: Array<{ id: number }> };
      const firstRoleId =
        Array.isArray(userWithRoles.roles) && userWithRoles.roles.length > 0
          ? userWithRoles.roles[0].id
          : "";
      const nextOrg: number | "" = isOrgLocked
        ? (lockedOrganizationId as number)
        : (user.organization_id ?? "");
      setEmail(user.email);
      setPassword("");
      setConfirmPassword("");
      setFirstname(user.firstname ?? "");
      setLastname(user.lastname ?? "");
      setPhone(user.phone ?? "");
      setLocale(user.locale || "fr");
      setCompanyName(user.company_name ?? "");
      setJobTitle(user.job_title ?? "");
      setOrganizationId(nextOrg);
      setRoleId(firstRoleId);
      setActive(user.active);
      setIsStaff(user.is_staff);
    } else {
      const nextOrg: number | "" = isOrgLocked ? (lockedOrganizationId as number) : "";
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setFirstname("");
      setLastname("");
      setPhone("");
      setLocale("fr");
      setCompanyName("");
      setJobTitle("");
      setOrganizationId(nextOrg);
      setRoleId("");
      setRoles([]);
      setActive(true);
      setIsStaff(false);
    }
  }, [isOpen, user, isOrgLocked, lockedOrganizationId]);

  const effectiveOrgId: number | "" = isOrgLocked
    ? (lockedOrganizationId as number)
    : organizationId;

  useEffect(() => {
    if (!isOpen) return;
    if (!effectiveOrgId) {
      setRoles([]);
      return;
    }

    let cancelled = false;
    setLoadingRoles(true);

    rolesApi
      .listByOrganization(Number(effectiveOrgId))
      .then((list) => {
        if (!cancelled) setRoles(list);
      })
      .catch(() => {
        if (!cancelled) setRoles([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingRoles(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, effectiveOrgId]);

  if (!isOpen) return null;

  function handleOrganizationChange(value: string) {
    if (isEdit || isOrgLocked) return;
    const nextOrgId = value ? Number(value) : "";
    setOrganizationId(nextOrgId);
    setRoleId("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);

    const trimmedPassword = password.trim();
    const trimmedConfirm = confirmPassword.trim();

    if (!isEdit && !trimmedPassword) {
      setLocalError(t("USER.PASSWORD_REQUIRED"));
      return;
    }

    if (trimmedPassword || trimmedConfirm) {
      if (trimmedPassword !== trimmedConfirm) {
        setLocalError(t("USER.PASSWORD_MISMATCH"));
        return;
      }
    }

    const normalizedRoleIds = roleId === "" ? [] : [Number(roleId)];

    const baseFields = {
      email: email.trim().toLowerCase(),
      firstname: firstname.trim() || null,
      lastname: lastname.trim() || null,
      phone: phone.trim() || null,
      locale: locale || "fr",
      company_name: companyName.trim() || null,
      job_title: jobTitle.trim() || null,
      active,
      is_staff: isStaff,
      role_ids: normalizedRoleIds,
    };

    if (isEdit && user) {
      const updatePayload: UserUpdatePayload = {
        ...baseFields,
        ...(trimmedPassword ? { password: trimmedPassword } : {}),
      };
      await onSubmit(updatePayload, user.id);
    } else {
      const createPayload: UserCreatePayload = {
        ...baseFields,
        password: trimmedPassword,
        organization_id: effectiveOrgId === "" ? null : Number(effectiveOrgId),
        reseller_id: 3,
      };
      await onSubmit(createPayload);
    }
  }

  const lockedOrganizationLabel =
    organizations.find((o) => o.id === Number(effectiveOrgId))?.name ||
    (effectiveOrgId
      ? `${t("USER.ORGANIZATION")} #${effectiveOrgId}`
      : t("USER.NO_ORGANIZATION"));

  const displayError = localError || errorMessage;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="panel-title">
            {isEdit ? `${t("USER.EDIT")} #${user?.id}` : t("USER.NEW")}
          </h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            {t("COMMON.CLOSE")}
          </button>
        </div>

        {displayError && <div className="login-error">{displayError}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="user-firstname">
                {t("USER.FIRSTNAME")}
              </label>
              <input
                id="user-firstname"
                className="form-input"
                type="text"
                value={firstname}
                onChange={(e) => setFirstname(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="user-lastname">
                {t("USER.LASTNAME")}
              </label>
              <input
                id="user-lastname"
                className="form-input"
                type="text"
                value={lastname}
                onChange={(e) => setLastname(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="user-email">
              {t("USER.EMAIL")} *
            </label>
            <input
              id="user-email"
              className="form-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="user-password">
                {isEdit ? t("USER.NEW_PASSWORD_OPTIONAL") : `${t("USER.PASSWORD")} *`}
              </label>
              <input
                id="user-password"
                className="form-input"
                type="password"
                required={!isEdit}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="user-confirm-password">
                {isEdit ? t("USER.REENTERPEPASSWORD") : `${t("USER.REENTERPEPASSWORD")} *`}
              </label>
              <input
                id="user-confirm-password"
                className="form-input"
                type="password"
                required={!isEdit || password.length > 0}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>

          <div className={isEdit || isOrgLocked ? "form-group" : "form-grid-2"}>
            {!isEdit && !isOrgLocked && (
              <div className="form-group">
                <label className="form-label" htmlFor="user-organization">
                  {t("USER.ORGANIZATION_REQUIRED_LABEL")}
                </label>
                <select
                  id="user-organization"
                  className="form-input"
                  required
                  value={effectiveOrgId}
                  onChange={(e) => handleOrganizationChange(e.target.value)}
                  disabled={loadingOrgs}
                >
                  <option value="">
                    {loadingOrgs
                      ? t("USER.LOADING_ORGANIZATIONS")
                      : t("USER.SELECT_ORGANIZATION")}
                  </option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isEdit && (
              <div className="form-group">
                <label className="form-label" htmlFor="user-organization">
                  {t("USER.ORGANIZATION")}
                </label>
                <input
                  id="user-organization"
                  className="form-input"
                  type="text"
                  value={lockedOrganizationLabel}
                  disabled
                  readOnly
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="user-role">
                {t("USER.ROLE")}
              </label>
              <select
                id="user-role"
                className="form-input"
                value={roleId}
                onChange={(e) => setRoleId(e.target.value ? Number(e.target.value) : "")}
                disabled={!effectiveOrgId || loadingRoles}
              >
                <option value="">
                  {!effectiveOrgId
                    ? t("USER.SELECT_ORG_FIRST_ROLE")
                    : loadingRoles
                      ? t("USER.LOADING_ROLES")
                      : t("USER.NO_ROLE_SELECTED")}
                </option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="user-locale">
                {t("USER.LOCALE")}
              </label>
              <select
                id="user-locale"
                className="form-input"
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
              >
                <option value="fr">fr</option>
                <option value="en">en</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="user-phone">
                {t("USER.PHONE")}
              </label>
              <input
                id="user-phone"
                className="form-input"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="user-company">
                {t("USER.COMPANY")}
              </label>
              <input
                id="user-company"
                className="form-input"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="user-job">
                {t("USER.JOB_TITLE")}
              </label>
              <input
                id="user-job"
                className="form-input"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
              />
            </div>
          </div>

          <div className="form-checks">
            <label className="check-label">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              {t("USER.ACTIVE_ACCOUNT")}
            </label>

            <label className="check-label">
              <input
                type="checkbox"
                checked={isStaff}
                onChange={(e) => setIsStaff(e.target.checked)}
              />
              {t("USER.IS_STAFF")}
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
              {t("COMMON.CANCEL")}
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? t("USER.SAVING") : isEdit ? t("COMMON.UPDATE") : t("COMMON.CREATE")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}