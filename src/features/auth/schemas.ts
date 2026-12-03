import { z } from "zod";

const emailSchema = z.string().email("Ingresa un correo válido.").max(190);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Ingresa tu contraseña."),
});

const passwordSchema = z
  .string()
  .min(8, "La contraseña debe tener entre 8 y 64 caracteres.")
  .max(64, "La contraseña debe tener entre 8 y 64 caracteres.")
  .regex(/[A-Za-z]/, "Incluye al menos una letra.")
  .regex(/[0-9]/, "Incluye al menos un número.");

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Ingresa tu nombre.").max(120),
    email: emailSchema,
    phone: z.string().max(20).optional(),
    password: passwordSchema,
    password_confirmation: z.string(),
  })
  .superRefine((values, context) => {
    if (values.password.toLocaleLowerCase() === values.email.toLocaleLowerCase()) {
      context.addIssue({
        code: "custom",
        path: ["password"],
        message: "La contraseña no puede ser igual al correo.",
      });
    }
    if (values.password !== values.password_confirmation) {
      context.addIssue({
        code: "custom",
        path: ["password_confirmation"],
        message: "Las contraseñas no coinciden.",
      });
    }
  });

export const profileSchema = z.object({
  name: z.string().trim().min(1, "Ingresa tu nombre.").max(120),
  phone: z.string().max(20, "El teléfono no debe superar 20 caracteres."),
});

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Ingresa tu contraseña actual."),
    new_password: passwordSchema,
    new_password_confirmation: z.string(),
  })
  .superRefine((values, context) => {
    if (values.new_password === values.current_password) {
      context.addIssue({
        code: "custom",
        path: ["new_password"],
        message: "La contraseña nueva debe ser distinta de la actual.",
      });
    }
    if (values.new_password !== values.new_password_confirmation) {
      context.addIssue({
        code: "custom",
        path: ["new_password_confirmation"],
        message: "Las contraseñas no coinciden.",
      });
    }
  });
