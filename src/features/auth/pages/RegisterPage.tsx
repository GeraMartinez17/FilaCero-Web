import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LoaderCircle, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { parseApiError } from "../../../api/client";
import { FormField } from "../../../components/forms/FormField";
import { useAuth } from "../use-auth";
import { registerSchema } from "../schemas";
import type { z } from "zod";

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { user, register: registerAdmin } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  if (user) return <Navigate to="/dashboard" replace />;

  const submit = handleSubmit(async ({ phone, ...values }) => {
    setSubmitting(true);
    try {
      await registerAdmin({ ...values, phone: phone || undefined });
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const parsed = parseApiError(error);
      const message =
        parsed.code === "EMAIL_TAKEN"
          ? "Ya existe una cuenta con ese correo."
          : parsed.code === "TOO_MANY_REQUESTS"
            ? "Demasiados intentos. Espera un momento y vuelve a intentarlo."
            : parsed.code === "NETWORK_ERROR"
              ? "No se pudo conectar con el servidor. Inténtalo de nuevo."
              : parsed.message;
      setError("root.server", { message });
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <main className="auth-page py-8">
      <section className="auth-card max-w-lg">
        <div className="brand-mark">
          <span className="brand-icon">
            <UserRoundPlus size={21} />
          </span>
          <span>FilaCero</span>
        </div>
        <p className="eyebrow">NUEVA CUENTA</p>
        <h1>Registra tu negocio</h1>
        <p className="muted mt-2">Crea la cuenta del administrador principal.</p>

        <form className="mt-7 space-y-4" onSubmit={submit} noValidate>
          <FormField
            label="Nombre completo"
            autoComplete="name"
            placeholder="Tu nombre"
            registration={register("name")}
            error={errors.name?.message}
          />
          <FormField
            label="Correo electrónico"
            type="email"
            autoComplete="email"
            placeholder="nombre@empresa.com"
            registration={register("email")}
            error={errors.email?.message}
          />
          <FormField
            label="Teléfono (opcional)"
            type="tel"
            autoComplete="tel"
            placeholder="951 000 0000"
            registration={register("phone")}
            error={errors.phone?.message}
          />
          <FormField
            label="Contraseña"
            type="password"
            autoComplete="new-password"
            placeholder="8 a 64 caracteres"
            registration={register("password")}
            error={errors.password?.message}
          />
          <FormField
            label="Confirmar contraseña"
            type="password"
            autoComplete="new-password"
            registration={register("password_confirmation")}
            error={errors.password_confirmation?.message}
          />
          <p className="text-xs leading-relaxed text-slate-500">
            Usa de 8 a 64 caracteres, incluyendo al menos una letra y un número. No uses
            tu correo como contraseña.
          </p>
          {errors.root?.server && (
            <p className="alert-error" role="alert">
              {errors.root.server.message}
            </p>
          )}
          <button className="button-primary w-full" type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <LoaderCircle className="animate-spin" size={18} />
                Creando cuenta…
              </>
            ) : (
              <>
                Crear cuenta <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          ¿Ya tienes cuenta?{" "}
          <Link className="text-link" to="/login">
            Inicia sesión
          </Link>
        </p>
      </section>
    </main>
  );
}
