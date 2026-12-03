import { zodResolver } from "@hookform/resolvers/zod";
import { Check, KeyRound, LoaderCircle, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { api, parseApiError } from "../../api/client";
import { FormField } from "../../components/forms/FormField";
import { useAuth } from "../auth/use-auth";
import { changePasswordSchema, profileSchema } from "../auth/schemas";
import type { z } from "zod";

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof changePasswordSchema>;

function serverMessage(error: unknown): string {
  const parsed = parseApiError(error);
  if (parsed.code === "NETWORK_ERROR") {
    return "No se pudo conectar con el servidor. Inténtalo de nuevo.";
  }
  return parsed.message;
}

export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? "", phone: user?.phone ?? "" },
  });
  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  useEffect(() => {
    profileForm.reset({ name: user?.name ?? "", phone: user?.phone ?? "" });
  }, [user, profileForm]);

  const saveProfile = profileForm.handleSubmit(async (values) => {
    setProfileLoading(true);
    setProfileSuccess(false);
    try {
      await updateUser({ name: values.name, phone: values.phone || null });
      setProfileSuccess(true);
    } catch (error) {
      profileForm.setError("root.server", { message: serverMessage(error) });
    } finally {
      setProfileLoading(false);
    }
  });

  const savePassword = passwordForm.handleSubmit(async (values) => {
    if (user && values.new_password.toLocaleLowerCase() === user.email.toLocaleLowerCase()) {
      passwordForm.setError("new_password", {
        message: "La contraseña no puede ser igual al correo.",
      });
      return;
    }

    setPasswordLoading(true);
    setPasswordSuccess(false);
    try {
      await api.put("/users/me/password", values);
      passwordForm.reset();
      setPasswordSuccess(true);
    } catch (error) {
      passwordForm.setError("root.server", { message: serverMessage(error) });
    } finally {
      setPasswordLoading(false);
    }
  });

  return (
    <div className="content-narrow">
      <div className="page-heading">
        <p className="eyebrow">CUENTA</p>
        <h1>Mi perfil</h1>
        <p className="muted">Administra tus datos personales y la seguridad de tu cuenta.</p>
      </div>

      <section className="panel-card">
        <div className="card-heading">
          <span className="card-icon"><UserRound size={19} /></span>
          <div>
            <h2>Datos personales</h2>
            <p>Tu correo electrónico no se puede modificar.</p>
          </div>
        </div>
        <form className="mt-6 space-y-5" onSubmit={saveProfile} noValidate>
          <FormField
            label="Nombre"
            autoComplete="name"
            registration={profileForm.register("name")}
            error={profileForm.formState.errors.name?.message}
          />
          <FormField
            label="Teléfono"
            type="tel"
            autoComplete="tel"
            registration={profileForm.register("phone")}
            error={profileForm.formState.errors.phone?.message}
          />
          <div className="space-y-1.5">
            <label className="form-label" htmlFor="profile-email">Correo electrónico</label>
            <input id="profile-email" className="form-input input-readonly" value={user?.email ?? ""} readOnly />
          </div>
          {profileForm.formState.errors.root?.server && (
            <p className="alert-error" role="alert">
              {profileForm.formState.errors.root.server.message}
            </p>
          )}
          {profileSuccess && (
            <p className="alert-success" role="status">
              <Check size={17} /> Perfil actualizado correctamente.
            </p>
          )}
          <div className="flex justify-end">
            <button className="button-primary" type="submit" disabled={profileLoading}>
              {profileLoading ? <LoaderCircle className="animate-spin" size={18} /> : null}
              Guardar cambios
            </button>
          </div>
        </form>
      </section>

      <section className="panel-card mt-5">
        <div className="card-heading">
          <span className="card-icon"><KeyRound size={19} /></span>
          <div>
            <h2>Cambiar contraseña</h2>
            <p>Usa de 8 a 64 caracteres, al menos una letra y un número.</p>
          </div>
        </div>
        <form className="mt-6 space-y-5" onSubmit={savePassword} noValidate>
          <FormField
            label="Contraseña actual"
            type="password"
            autoComplete="current-password"
            registration={passwordForm.register("current_password")}
            error={passwordForm.formState.errors.current_password?.message}
          />
          <FormField
            label="Contraseña nueva"
            type="password"
            autoComplete="new-password"
            registration={passwordForm.register("new_password")}
            error={passwordForm.formState.errors.new_password?.message}
          />
          <FormField
            label="Confirmar contraseña nueva"
            type="password"
            autoComplete="new-password"
            registration={passwordForm.register("new_password_confirmation")}
            error={passwordForm.formState.errors.new_password_confirmation?.message}
          />
          {passwordForm.formState.errors.root?.server && (
            <p className="alert-error" role="alert">
              {passwordForm.formState.errors.root.server.message}
            </p>
          )}
          {passwordSuccess && (
            <p className="alert-success" role="status">
              <Check size={17} /> Contraseña actualizada correctamente.
            </p>
          )}
          <div className="flex justify-end">
            <button className="button-primary" type="submit" disabled={passwordLoading}>
              {passwordLoading ? <LoaderCircle className="animate-spin" size={18} /> : null}
              Actualizar contraseña
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
