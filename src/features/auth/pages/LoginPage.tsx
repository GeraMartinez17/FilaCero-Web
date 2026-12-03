import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LoaderCircle, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { parseApiError } from "../../../api/client";
import { FormField } from "../../../components/forms/FormField";
import { useAuth } from "../use-auth";
import { loginSchema } from "../schemas";
import type { z } from "zod";

type LoginValues = z.infer<typeof loginSchema>;

const knownErrors: Record<string, string> = {
  INVALID_CREDENTIALS: "El correo o la contraseña no son correctos.",
  ACCOUNT_DISABLED: "Esta cuenta está desactivada. Contacta al administrador.",
  ROLE_NOT_ALLOWED: "Esta aplicación es exclusiva para administradores y empleados.",
  TOO_MANY_REQUESTS: "Demasiados intentos. Espera un momento y vuelve a intentarlo.",
};

export function LoginPage() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const logoutWarning =
    (location.state as { logoutWarning?: string } | null)?.logoutWarning;
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to="/dashboard" replace />;

  const submit = handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      await signIn(values);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const parsed = parseApiError(error);
      setError("root.server", {
        message:
          knownErrors[parsed.code] ??
          (parsed.code === "NETWORK_ERROR"
            ? "No se pudo conectar con el servidor. Inténtalo de nuevo."
            : parsed.message),
      });
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="brand-mark">
          <span className="brand-icon">
            <LockKeyhole size={21} />
          </span>
          <span>FilaCero</span>
        </div>
        <p className="eyebrow">PORTAL DE PERSONAL</p>
        <h1>Bienvenido de nuevo</h1>
        <p className="muted mt-2">Inicia sesión con tu cuenta de administrador o empleado.</p>

        {logoutWarning && (
          <p className="alert-error mt-5" role="alert">
            {logoutWarning}
          </p>
        )}
        <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
          <FormField
            label="Correo electrónico"
            type="email"
            autoComplete="email"
            placeholder="nombre@empresa.com"
            registration={register("email")}
            error={errors.email?.message}
          />
          <FormField
            label="Contraseña"
            type="password"
            autoComplete="current-password"
            placeholder="Tu contraseña"
            registration={register("password")}
            error={errors.password?.message}
          />
          {errors.root?.server && (
            <p className="alert-error" role="alert">
              {errors.root.server.message}
            </p>
          )}
          <button className="button-primary w-full" type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <LoaderCircle className="animate-spin" size={18} />
                Iniciando sesión…
              </>
            ) : (
              <>
                Iniciar sesión <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <p className="mt-7 text-center text-sm text-slate-500">
          ¿Aún no tienes cuenta?{" "}
          <Link className="text-link" to="/register">
            Registrar administrador
          </Link>
        </p>
      </section>
      <p className="auth-footnote">Acceso exclusivo para el equipo de FilaCero</p>
    </main>
  );
}
