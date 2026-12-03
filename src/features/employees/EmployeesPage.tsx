import { zodResolver } from "@hookform/resolvers/zod";
import {
  KeyRound,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  UserPlus,
  UserRoundX,
  UserRoundCheck,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api, parseApiError } from "../../api/client";
import { FormField } from "../../components/forms/FormField";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  PageHeading,
  Pagination,
} from "../shared/Components";
import { pageSize } from "../shared/api";
import type { Page, User } from "../shared/types";

const employeeCreateSchema = z
  .object({
    name: z.string().trim().min(1, "Ingresa el nombre del empleado.").max(120),
    email: z.string().email("Ingresa un correo válido.").max(190),
    phone: z.string().max(20, "El teléfono no debe superar 20 caracteres."),
    password: z
      .string()
      .min(8, "La contraseña debe tener entre 8 y 64 caracteres.")
      .max(64, "La contraseña debe tener entre 8 y 64 caracteres.")
      .regex(/[A-Za-z]/, "Incluye al menos una letra.")
      .regex(/[0-9]/, "Incluye al menos un número."),
  })
  .superRefine(({ email, password }, context) => {
    if (email.toLocaleLowerCase() === password.toLocaleLowerCase()) {
      context.addIssue({
        code: "custom",
        path: ["password"],
        message: "La contraseña no puede ser igual al correo.",
      });
    }
  });

const employeeEditSchema = z.object({
  name: z.string().trim().min(1, "Ingresa el nombre.").max(120),
});

const employeePasswordSchema = z
  .object({
    new_password: z
      .string()
      .min(8, "La contraseña debe tener entre 8 y 64 caracteres.")
      .max(64, "La contraseña debe tener entre 8 y 64 caracteres.")
      .regex(/[A-Za-z]/, "Incluye al menos una letra.")
      .regex(/[0-9]/, "Incluye al menos un número."),
    new_password_confirmation: z.string(),
  })
  .superRefine(({ new_password, new_password_confirmation }, context) => {
    if (new_password !== new_password_confirmation) {
      context.addIssue({
        code: "custom",
        path: ["new_password_confirmation"],
        message: "Las contraseñas no coinciden.",
      });
    }
  });

type CreateValues = z.infer<typeof employeeCreateSchema>;
type EditValues = z.infer<typeof employeeEditSchema>;
type ResetPasswordValues = z.infer<typeof employeePasswordSchema>;

const createDefaults: CreateValues = {
  name: "",
  email: "",
  phone: "",
  password: "",
};

function apiMessage(error: unknown): string {
  const parsed = parseApiError(error);
  if (parsed.code === "EMAIL_TAKEN") return "Ya existe una cuenta con ese correo.";
  if (parsed.code === "TOO_MANY_REQUESTS") {
    return "Se alcanzó el límite de intentos. Espera antes de volver a intentarlo.";
  }
  return parsed.code === "NETWORK_ERROR"
    ? "No se pudo conectar con el servidor."
    : parsed.message;
}

export function EmployeesPage() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [resetting, setResetting] = useState<User | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const activeFilter =
    status === "all" ? undefined : status === "active" ? true : false;
  const employeesQuery = useQuery({
    queryKey: ["employees", query, status, page],
    queryFn: async () => {
      const response = await api.get<Page<User>>("/users", {
        params: {
          q: query || undefined,
          is_active: activeFilter,
          page,
          per_page: pageSize,
        },
      });
      return response.data;
    },
  });

  const createForm = useForm<CreateValues>({
    resolver: zodResolver(employeeCreateSchema),
    defaultValues: createDefaults,
  });
  const editForm = useForm<EditValues>({ resolver: zodResolver(employeeEditSchema) });
  const resetForm = useForm<ResetPasswordValues>({
    resolver: zodResolver(employeePasswordSchema),
  });

  const createMutation = useMutation({
    mutationFn: async (values: CreateValues) => {
      const { phone, ...payload } = values;
      return api.post("/users", { ...payload, phone: phone || null });
    },
    onSuccess: async () => {
      setCreateOpen(false);
      createForm.reset(createDefaults);
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
    },
  });

  const editMutation = useMutation({
    mutationFn: async ({ id, name }: { id: number; name: string }) =>
      api.patch(`/users/${id}`, { name }),
    onSuccess: async () => {
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (employee: User) =>
      api.patch(`/users/${employee.id}`, { is_active: !employee.is_active }),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
    },
    onError: (error) => setActionError(apiMessage(error)),
  });

  const resetMutation = useMutation({
    mutationFn: async ({
      employeeId,
      values,
    }: {
      employeeId: number;
      values: ResetPasswordValues;
    }) => api.put(`/users/${employeeId}/password`, values),
    onSuccess: () => {
      setActionError(null);
    },
  });

  const submitCreate = createForm.handleSubmit(async (values) => {
    createMutation.reset();
    try {
      await createMutation.mutateAsync(values);
    } catch {
      return;
    }
  });
  const submitEdit = editForm.handleSubmit(async (values) => {
    if (!editing) return;
    editMutation.reset();
    try {
      await editMutation.mutateAsync({ id: editing.id, name: values.name });
    } catch {
      return;
    }
  });
  const submitPassword = resetForm.handleSubmit(async (values) => {
    if (!resetting) return;
    if (
      values.new_password.toLocaleLowerCase() === resetting.email.toLocaleLowerCase()
    ) {
      resetForm.setError("new_password", {
        message: "La contraseña no puede ser igual al correo del empleado.",
      });
      return;
    }
    resetMutation.reset();
    try {
      await resetMutation.mutateAsync({ employeeId: resetting.id, values });
    } catch {
      return;
    }
  });

  return (
    <div>
      <PageHeading
        title="Empleados"
        description="Administra las cuentas del personal y su acceso."
        action={
          <button
            className="button-primary"
            onClick={() => {
              createMutation.reset();
              setCreateOpen(true);
            }}
          >
            <Plus size={18} /> Crear empleado
          </button>
        }
      />

      <section className="panel-card">
        <div className="filters-row">
          <div className="search-field">
            <Search size={18} />
            <input
              aria-label="Buscar empleado por nombre o correo"
              placeholder="Buscar por nombre o correo"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="filter-field">
            <label className="form-label" htmlFor="employee-status">Estado</label>
            <select
              id="employee-status"
              className="form-input"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as typeof status);
                setPage(1);
              }}
            >
              <option value="all">Todos</option>
              <option value="active">Activos</option>
              <option value="inactive">Desactivados</option>
            </select>
          </div>
        </div>

        {actionError && <ErrorState message={actionError} />}
        {employeesQuery.isPending ? (
          <LoadingState label="Cargando empleados…" />
        ) : employeesQuery.isError ? (
          <ErrorState
            message={apiMessage(employeesQuery.error)}
            onRetry={() => void employeesQuery.refetch()}
          />
        ) : employeesQuery.data.data.length === 0 ? (
          <EmptyState
            title="No se encontraron empleados"
            description="Prueba con otros filtros o crea una cuenta nueva."
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Empleado</th>
                  <th>Teléfono</th>
                  <th>Estado</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {employeesQuery.data.data.map((employee) => (
                  <tr key={employee.id}>
                    <td>
                      <div className="table-primary">{employee.name}</div>
                      <div className="table-secondary">{employee.email}</div>
                    </td>
                    <td>{employee.phone || "—"}</td>
                    <td>
                      <span className={`status-pill ${employee.is_active ? "status-good" : "status-muted"}`}>
                        {employee.is_active ? "Activo" : "Desactivado"}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="icon-action"
                          title="Editar nombre"
                          aria-label={`Editar ${employee.name}`}
                          onClick={() => {
                            editMutation.reset();
                            editForm.reset({ name: employee.name });
                            setEditing(employee);
                          }}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="icon-action"
                          title="Restablecer contraseña"
                          aria-label={`Restablecer contraseña de ${employee.name}`}
                          onClick={() => {
                            resetMutation.reset();
                            resetForm.reset();
                            setResetting(employee);
                          }}
                        >
                          <KeyRound size={16} />
                        </button>
                        <button
                          className="button-secondary button-small"
                          disabled={toggleMutation.isPending}
                          onClick={() => {
                            if (
                              employee.is_active &&
                              !window.confirm(`¿Desactivar la cuenta de ${employee.name}?`)
                            ) return;
                            toggleMutation.mutate(employee);
                          }}
                        >
                          {employee.is_active ? (
                            <><UserRoundX size={15} /> Desactivar</>
                          ) : (
                            <><UserRoundCheck size={15} /> Activar</>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={employeesQuery.data?.meta} onChange={setPage} />
      </section>

      {createOpen && (
        <Modal
          title="Crear empleado"
          description="La cuenta quedará asociada a tu administración."
          onClose={() => setCreateOpen(false)}
        >
          <form className="form-stack" onSubmit={submitCreate} noValidate>
            <FormField label="Nombre completo" registration={createForm.register("name")} error={createForm.formState.errors.name?.message} />
            <FormField label="Correo electrónico" type="email" autoComplete="email" registration={createForm.register("email")} error={createForm.formState.errors.email?.message} />
            <FormField label="Teléfono (opcional)" type="tel" registration={createForm.register("phone")} error={createForm.formState.errors.phone?.message} />
            <FormField label="Contraseña inicial" type="password" autoComplete="new-password" registration={createForm.register("password")} error={createForm.formState.errors.password?.message} />
            <p className="form-hint">8 a 64 caracteres, al menos una letra y un número; no puede ser igual al correo.</p>
            {createMutation.isError && <ErrorState message={apiMessage(createMutation.error)} />}
            <div className="modal-actions">
              <button className="button-secondary" type="button" onClick={() => setCreateOpen(false)}>Cancelar</button>
              <button className="button-primary" type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? <LoaderCircle className="animate-spin" size={17} /> : <UserPlus size={17} />}
                Crear cuenta
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title="Editar empleado" onClose={() => setEditing(null)}>
          <form className="form-stack" onSubmit={submitEdit} noValidate>
            <p className="text-sm text-slate-500">{editing.email}</p>
            <FormField label="Nombre" registration={editForm.register("name")} error={editForm.formState.errors.name?.message} />
            {editMutation.isError && <ErrorState message={apiMessage(editMutation.error)} />}
            <div className="modal-actions">
              <button className="button-secondary" type="button" onClick={() => setEditing(null)}>Cancelar</button>
              <button className="button-primary" type="submit" disabled={editMutation.isPending}>
                {editMutation.isPending && <LoaderCircle className="animate-spin" size={17} />}
                Guardar cambios
              </button>
            </div>
          </form>
        </Modal>
      )}

      {resetting && (
        <Modal
          title="Restablecer contraseña"
          description={`Nueva contraseña para ${resetting.name}.`}
          onClose={() => setResetting(null)}
        >
          <form className="form-stack" onSubmit={submitPassword} noValidate>
            <div className="notice-box">
              <KeyRound size={18} />
              <span>
                Al guardar, se revocarán todas las sesiones activas del empleado. La
                contraseña no se mostrará nuevamente; compártela por un canal seguro.
              </span>
            </div>
            <FormField label="Contraseña nueva" type="password" autoComplete="new-password" registration={resetForm.register("new_password")} error={resetForm.formState.errors.new_password?.message} />
            <FormField label="Confirmar contraseña nueva" type="password" autoComplete="new-password" registration={resetForm.register("new_password_confirmation")} error={resetForm.formState.errors.new_password_confirmation?.message} />
            <p className="form-hint">8 a 64 caracteres, al menos una letra y un número; no puede ser igual al correo.</p>
            {resetMutation.isError && (
              <ErrorState
                message={apiMessage(resetMutation.error)}
              />
            )}
            {resetMutation.isSuccess && (
              <p className="alert-success" role="status">Contraseña restablecida y sesiones revocadas.</p>
            )}
            <div className="modal-actions">
              <button className="button-secondary" type="button" onClick={() => setResetting(null)}>Cancelar</button>
              <button className="button-primary" type="submit" disabled={resetMutation.isPending || resetMutation.isSuccess}>
                {resetMutation.isPending && <LoaderCircle className="animate-spin" size={17} />}
                Restablecer contraseña
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
