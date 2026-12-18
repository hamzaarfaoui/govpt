import { useEffect, useState, type FormEvent } from "react";
import { organizationsApi } from "../../api/organizations";
import { rolesApi } from "../../api/roles";
import type { OrganizationItem } from "../../types/organization";
import type { RoleItem } from "../../types/role";
import type { UserCreatePayload, UserItem, UserUpdatePayload } from "../../types/user";

interface UserFormModalProps {
  isOpen: boolean;
  user: UserItem | null; // null = création, UserItem = édition
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: UserCreatePayload | UserUpdatePayload, userId?: number) => Promise<void>;
}

export function UserFormModal({
  isOpen,
  user,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: UserFormModalProps) {
  const isEdit = Boolean(user);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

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

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (user) {
      const userWithRoles = user as UserItem & { roles?: Array<{ id: number }> };
      const firstRoleId =
        Array.isArray(userWithRoles.roles) && userWithRoles.roles.length > 0
          ? userWithRoles.roles[0].id
          : "";
      setEmail(user.email);
      setPassword("");
      setFirstname(user.firstname ?? "");
      setLastname(user.lastname ?? "");
      setPhone(user.phone ?? "");
      setLocale(user.locale || "fr");
      setCompanyName(user.company_name ?? "");
      setJobTitle(user.job_title ?? "");
      setOrganizationId(user.organization_id ?? "");
      setRoleId(firstRoleId);
      setActive(user.active);
      setIsStaff(user.is_staff);
    } else {
      setEmail("");
      setPassword("");
      setFirstname("");
      setLastname("");
      setPhone("");
      setLocale("fr");
      setCompanyName("");
      setJobTitle("");
      setOrganizationId("");
      setRoleId("");
      setRoles([]);
      setActive(true);
      setIsStaff(false);
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return;
    if (!organizationId) {
      setRoles([]);
      return;
    }

    let cancelled = false;
    setLoadingRoles(true);

    rolesApi
      .listByOrganization(Number(organizationId))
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
  }, [isOpen, organizationId]);

  if (!isOpen) return null;

  function handleOrganizationChange(value: string) {
    if (isEdit) return;
    const nextOrgId = value ? Number(value) : "";
    setOrganizationId(nextOrgId);
    setRoleId("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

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
        ...(password.trim() ? { password: password.trim() } : {}),
      };
      await onSubmit(updatePayload, user.id);
    } else {
      const createPayload: UserCreatePayload = {
        ...baseFields,
        password: password.trim(),
        organization_id: organizationId === "" ? null : Number(organizationId),
        reseller_id: 3,
      };
      await onSubmit(createPayload);
    }
  }

  const lockedOrganizationLabel =
    organizations.find((o) => o.id === Number(organizationId))?.name ||
    (organizationId ? `Organisation #${organizationId}` : "Aucune organisation");

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="panel-title">
            {isEdit ? `Modifier l'utilisateur #${user?.id}` : "Nouvel utilisateur"}
          </h2>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Fermer
          </button>
        </div>

        {errorMessage && <div className="login-error">{errorMessage}</div>}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="user-firstname">Prénom</label>
              <input
                id="user-firstname"
                className="form-input"
                type="text"
                value={firstname}
                onChange={(e) => setFirstname(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="user-lastname">Nom</label>
              <input
                id="user-lastname"
                className="form-input"
                type="text"
                value={lastname}
                onChange={(e) => setLastname(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="user-email">E-mail *</label>
              <input
                id="user-email"
                className="form-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="user-password">
                {isEdit ? "Nouveau mot de passe (optionnel)" : "Mot de passe *"}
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
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="user-organization">
                Organisation {!isEdit && "*"}
              </label>
              {isEdit ? (
                <input
                  id="user-organization"
                  className="form-input"
                  type="text"
                  value={lockedOrganizationLabel}
                  disabled
                  readOnly
                />
              ) : (
                <select
                  id="user-organization"
                  className="form-input"
                  required
                  value={organizationId}
                  onChange={(e) => handleOrganizationChange(e.target.value)}
                  disabled={loadingOrgs}
                >
                  <option value="">
                    {loadingOrgs
                      ? "Chargement des organisations..."
                      : "-- Sélectionner une organisation --"}
                  </option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="user-role">
                Rôle de l&apos;organisation
              </label>
              <select
                id="user-role"
                className="form-input"
                value={roleId}
                onChange={(e) => setRoleId(e.target.value ? Number(e.target.value) : "")}
                disabled={!organizationId || loadingRoles}
              >
                <option value="">
                  {!organizationId
                    ? "-- Sélectionnez d'abord une organisation --"
                    : loadingRoles
                      ? "Chargement des rôles..."
                      : "-- Aucun rôle / Sélectionner un rôle --"}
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
              <label className="form-label" htmlFor="user-locale">Langue</label>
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
              <label className="form-label" htmlFor="user-phone">Téléphone</label>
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
              <label className="form-label" htmlFor="user-company">Entreprise</label>
              <input
                id="user-company"
                className="form-input"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="user-job">Poste</label>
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
              Compte actif
            </label>

            <label className="check-label">
              <input
                type="checkbox"
                checked={isStaff}
                onChange={(e) => setIsStaff(e.target.checked)}
              />
              Membre staff
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
              Annuler
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? "Enregistrement..." : isEdit ? "Mettre à jour" : "Créer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}