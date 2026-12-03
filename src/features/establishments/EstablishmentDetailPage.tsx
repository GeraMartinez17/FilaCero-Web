import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  Building2,
  Check,
  LoaderCircle,
  Pencil,
  Plus,
  UserMinus,
  Users,
  Wrench,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "../../api/client";
import { FormField } from "../../components/forms/FormField";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
} from "../shared/Components";
import { errorMessage, fetchActiveEmployees, fetchServices } from "../shared/api";
import type {
  Establishment,
  Service,
  StaffAssignment,
  User,
} from "../shared/types";

const establishmentSchema = z.object({
  name: z.string().trim().min(1, "Ingresa el nombre.").max(120),
  address: z.string().trim().min(1, "Ingresa la dirección.").max(255),
  phone: z.string().max(20, "El teléfono no debe superar 20 caracteres."),
  description: z.string().max(500, "La descripción no debe superar 500 caracteres."),
  timezone: z.string().trim().min(1, "Ingresa la zona horaria.").max(40),
});

const serviceSchema = z.object({
  name: z.string().trim().min(1, "Ingresa el nombre.").max(120),
  description: z.string().max(500, "La descripción no debe superar 500 caracteres."),
  avg_duration_min: z.number().int("Ingresa minutos enteros.").min(1, "Debe ser al menos 1 minuto."),
});

const assignmentSchema = z.object({
  user_id: z.number().int().positive("Selecciona un empleado."),
});

type EstablishmentValues = z.infer<typeof establishmentSchema>;
type ServiceValues = z.infer<typeof serviceSchema>;
type AssignmentValues = z.infer<typeof assignmentSchema>;

const emptyEstablishment: EstablishmentValues = {
  name: "",
  address: "",
  phone: "",
  description: "",
  timezone: "America/Mexico_City",
};
const emptyService: ServiceValues = {
  name: "",
  description: "",
  avg_duration_min: 30,
};

const staffErrors: Record<string, string> = {
  EMPLOYEE_NOT_FOUND: "El empleado no existe o no pertenece a tu cuenta.",
  STAFF_ALREADY_ASSIGNED: "Este empleado ya está asignado al establecimiento.",
  EMPLOYEE_NOT_ELIGIBLE: "El empleado no está activo o no puede asignarse.",
  USERS_UNAVAILABLE: "No se pudo validar el empleado. El servicio de usuarios no está disponible.",
};

export function EstablishmentDetailPage() {
  const { id } = useParams();
  const establishmentId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serviceEditor, setServiceEditor] = useState<Service | "new" | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const establishmentForm = useForm<EstablishmentValues>({
    resolver: zodResolver(establishmentSchema),
    defaultValues: emptyEstablishment,
  });
  const serviceForm = useForm<ServiceValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: emptyService,
  });
  const assignmentForm = useForm<AssignmentValues>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: { user_id: 0 },
  });

  const establishmentQuery = useQuery({
    queryKey: ["establishments", "detail", establishmentId],
    queryFn: async () => {
      const response = await api.get<{ data: { establishment: Establishment } }>(
        `/establishments/${establishmentId}`,
      );
      return response.data.data.establishment;
    },
    enabled: Number.isInteger(establishmentId) && establishmentId > 0,
  });
  const servicesQuery = useQuery({
    queryKey: ["establishments", establishmentId, "services"],
    queryFn: () => fetchServices(establishmentId),
    enabled: Number.isInteger(establishmentId) && establishmentId > 0,
  });
  const staffQuery = useQuery({
    queryKey: ["establishments", establishmentId, "staff"],
    queryFn: async () => {
      const response = await api.get<{ data: StaffAssignment[] }>(
        `/establishments/${establishmentId}/staff`,
      );
      return response.data.data;
    },
    enabled: Number.isInteger(establishmentId) && establishmentId > 0,
  });
  const employeesQuery = useQuery({
    queryKey: ["employees", "active", "all"],
    queryFn: fetchActiveEmployees,
  });

  useEffect(() => {
    const establishment = establishmentQuery.data;
    if (!establishment) return;
    establishmentForm.reset({
      name: establishment.name,
      address: establishment.address,
      phone: establishment.phone ?? "",
      description: establishment.description ?? "",
      timezone: establishment.timezone,
    });
  }, [establishmentQuery.data, establishmentForm]);

  const refreshEstablishmentData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["establishments"] }),
      queryClient.invalidateQueries({
        queryKey: ["establishments", establishmentId, "services"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["establishments", establishmentId, "staff"],
      }),
    ]);
  };

  const updateEstablishment = useMutation({
    mutationFn: async (values: EstablishmentValues) => {
      const { phone, description, ...data } = values;
      return api.put(`/establishments/${establishmentId}`, {
        ...data,
        phone: phone || null,
        description: description || null,
      });
    },
    onSuccess: refreshEstablishmentData,
  });
  const deactivateEstablishment = useMutation({
    mutationFn: () => api.delete(`/establishments/${establishmentId}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["establishments"] });
      navigate("/establishments");
    },
  });
  const saveService = useMutation({
    mutationFn: async (values: ServiceValues) => {
      const payload = {
        ...values,
        description: values.description || null,
      };
      if (serviceEditor && serviceEditor !== "new") {
        return api.put(`/services/${serviceEditor.id}`, {
          ...payload,
          is_active: serviceEditor.is_active,
        });
      }
      return api.post(`/establishments/${establishmentId}/services`, payload);
    },
    onSuccess: async () => {
      setServiceEditor(null);
      await refreshEstablishmentData();
    },
  });
  const deactivateService = useMutation({
    mutationFn: (serviceId: number) => api.delete(`/services/${serviceId}`),
    onSuccess: async () => {
      setActionError(null);
      await refreshEstablishmentData();
    },
    onError: (error) => setActionError(errorMessage(error)),
  });
  const assignStaff = useMutation({
    mutationFn: (userId: number) =>
      api.post(`/establishments/${establishmentId}/staff`, { user_id: userId }),
    onSuccess: async () => {
      assignmentForm.reset({ user_id: 0 });
      setActionError(null);
      await queryClient.invalidateQueries({
        queryKey: ["establishments", establishmentId, "staff"],
      });
    },
  });
  const removeStaff = useMutation({
    mutationFn: (userId: number) =>
      api.delete(`/establishments/${establishmentId}/staff/${userId}`),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({
        queryKey: ["establishments", establishmentId, "staff"],
      });
    },
    onError: (error) => setActionError(errorMessage(error)),
  });

  const submitEstablishment = establishmentForm.handleSubmit(async (values) => {
    updateEstablishment.reset();
    try {
      await updateEstablishment.mutateAsync(values);
    } catch {
      return;
    }
  });
  const submitService = serviceForm.handleSubmit(async (values) => {
    saveService.reset();
    try {
      await saveService.mutateAsync(values);
    } catch {
      return;
    }
  });
  const submitAssignment = assignmentForm.handleSubmit(async ({ user_id }) => {
    assignStaff.reset();
    try {
      await assignStaff.mutateAsync(user_id);
    } catch {
      return;
    }
  });

  if (!Number.isInteger(establishmentId) || establishmentId < 1) {
    return <Navigate to="/establishments" replace />;
  }
  if (establishmentQuery.isPending) return <LoadingState label="Cargando establecimiento…" />;
  if (establishmentQuery.isError) {
    return (
      <div>
        <Link className="back-link" to="/establishments"><ArrowLeft size={17} /> Establecimientos</Link>
        <div className="mt-5">
          <ErrorState
            message={errorMessage(establishmentQuery.error)}
            onRetry={() => void establishmentQuery.refetch()}
          />
        </div>
      </div>
    );
  }
  const establishment = establishmentQuery.data;

  return (
    <div>
      <Link className="back-link" to="/establishments"><ArrowLeft size={17} /> Establecimientos</Link>
      <div className="page-heading mt-5">
        <p className="eyebrow">ADMINISTRACIÓN</p>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1>{establishment.name}</h1>
            <p className="muted">{establishment.address}</p>
          </div>
          <span className={`status-pill ${establishment.is_active ? "status-good" : "status-muted"}`}>
            {establishment.is_active ? "Activo" : "Desactivado"}
          </span>
        </div>
      </div>

      {actionError && <div className="mb-5"><ErrorState message={actionError} /></div>}

      <section className="panel-card">
        <div className="card-heading">
          <span className="card-icon"><Building2 size={19} /></span>
          <div><h2>Datos del establecimiento</h2><p>Actualiza dirección, contacto y zona horaria.</p></div>
        </div>
        <form className="form-grid mt-6" onSubmit={submitEstablishment} noValidate>
          <FormField label="Nombre" registration={establishmentForm.register("name")} error={establishmentForm.formState.errors.name?.message} />
          <FormField label="Dirección" registration={establishmentForm.register("address")} error={establishmentForm.formState.errors.address?.message} />
          <FormField label="Teléfono" type="tel" registration={establishmentForm.register("phone")} error={establishmentForm.formState.errors.phone?.message} />
          <FormField label="Zona horaria" registration={establishmentForm.register("timezone")} error={establishmentForm.formState.errors.timezone?.message} />
          <div className="space-y-1.5 md:col-span-2">
            <label className="form-label" htmlFor="detail-description">Descripción</label>
            <textarea id="detail-description" className="form-input form-textarea" rows={3} {...establishmentForm.register("description")} />
            {establishmentForm.formState.errors.description && <p className="form-error">{establishmentForm.formState.errors.description.message}</p>}
          </div>
          {updateEstablishment.isError && <div className="md:col-span-2"><ErrorState message={errorMessage(updateEstablishment.error)} /></div>}
          {updateEstablishment.isSuccess && <p className="alert-success md:col-span-2"><Check size={17} /> Datos guardados.</p>}
          <div className="form-grid-actions md:col-span-2">
            <button className="button-primary" type="submit" disabled={updateEstablishment.isPending}>
              {updateEstablishment.isPending && <LoaderCircle className="animate-spin" size={17} />}
              Guardar cambios
            </button>
            <button className="button-danger" type="button" onClick={() => {
              deactivateEstablishment.reset();
              setDeleteOpen(true);
            }}>
              Desactivar establecimiento
            </button>
          </div>
        </form>
      </section>

      <div className="detail-grid mt-5">
        <section className="panel-card">
          <div className="card-heading justify-between">
            <div className="flex items-center gap-3">
              <span className="card-icon"><Wrench size={19} /></span>
              <div><h2>Servicios</h2><p>Servicios disponibles en esta sucursal.</p></div>
            </div>
            <button className="button-secondary button-small" onClick={() => {
              serviceForm.reset(emptyService);
              saveService.reset();
              setServiceEditor("new");
            }}><Plus size={16} /> Agregar</button>
          </div>
          {servicesQuery.isPending ? (
            <LoadingState label="Cargando servicios…" />
          ) : servicesQuery.isError ? (
            <ErrorState message={errorMessage(servicesQuery.error)} onRetry={() => void servicesQuery.refetch()} />
          ) : servicesQuery.data.length === 0 ? (
            <EmptyState title="Aún no hay servicios" description="Agrega el primer servicio para esta sucursal." />
          ) : (
            <div className="compact-list">
              {servicesQuery.data.map((service) => (
                <div className="compact-row" key={service.id}>
                  <div className="min-w-0">
                    <p className="table-primary">{service.name}</p>
                    <p className="table-secondary">{service.avg_duration_min} min · {service.description || "Sin descripción"}</p>
                  </div>
                  <span className={`status-pill ${service.is_active ? "status-good" : "status-muted"}`}>{service.is_active ? "Activo" : "Inactivo"}</span>
                  <div className="table-actions">
                    <button className="icon-action" aria-label={`Editar ${service.name}`} onClick={() => {
                      saveService.reset();
                      serviceForm.reset({
                        name: service.name,
                        description: service.description ?? "",
                        avg_duration_min: service.avg_duration_min,
                      });
                      setServiceEditor(service);
                    }}><Pencil size={15} /></button>
                    {service.is_active && (
                      <button className="button-danger button-small" disabled={deactivateService.isPending} onClick={() => {
                        if (window.confirm(`¿Desactivar el servicio “${service.name}”?`)) {
                          deactivateService.mutate(service.id);
                        }
                      }}>Desactivar</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel-card">
          <div className="card-heading">
            <span className="card-icon"><Users size={19} /></span>
            <div><h2>Personal asignado</h2><p>Selecciona empleados activos de tu cuenta.</p></div>
          </div>
          {employeesQuery.isError && <div className="mt-4"><ErrorState message={errorMessage(employeesQuery.error)} onRetry={() => void employeesQuery.refetch()} /></div>}
          {!employeesQuery.isError && (
            <form className="assign-row mt-5" onSubmit={submitAssignment} noValidate>
              <div className="min-w-0 flex-1">
                <label className="form-label" htmlFor="staff-select">Empleado activo</label>
                <select
                  id="staff-select"
                  className="form-input"
                  defaultValue=""
                  {...assignmentForm.register("user_id", { valueAsNumber: true })}
                >
                  <option value="" disabled>Selecciona un empleado</option>
                  {employeesQuery.data?.map((employee: User) => (
                    <option key={employee.id} value={employee.id}>{employee.name} · {employee.email}</option>
                  ))}
                </select>
                {assignmentForm.formState.errors.user_id && <p className="form-error">{assignmentForm.formState.errors.user_id.message}</p>}
              </div>
              <button className="button-primary self-end" type="submit" disabled={assignStaff.isPending || !employeesQuery.data?.length}>
                {assignStaff.isPending ? <LoaderCircle className="animate-spin" size={17} /> : <Plus size={17} />}
                Asignar
              </button>
            </form>
          )}
          {assignStaff.isError && <div className="mt-4"><ErrorState message={errorMessage(assignStaff.error, staffErrors)} /></div>}
          {staffQuery.isPending ? (
            <LoadingState label="Cargando personal…" />
          ) : staffQuery.isError ? (
            <ErrorState message={errorMessage(staffQuery.error)} onRetry={() => void staffQuery.refetch()} />
          ) : staffQuery.data.length === 0 ? (
            <EmptyState title="Sin personal asignado" description="Asigna un empleado para que pueda operar esta sucursal." />
          ) : (
            <div className="compact-list">
              {staffQuery.data.map((staff) => (
                <div className="compact-row" key={staff.user_id}>
                  <div className="avatar">{staff.employee_name.charAt(0).toUpperCase()}</div>
                  <p className="table-primary flex-1">{staff.employee_name}</p>
                  <button className="icon-action danger-action" aria-label={`Quitar a ${staff.employee_name}`} title="Quitar empleado" disabled={removeStaff.isPending} onClick={() => {
                    if (window.confirm(`¿Quitar a ${staff.employee_name} de este establecimiento?`)) {
                      removeStaff.mutate(staff.user_id);
                    }
                  }}><UserMinus size={17} /></button>
                </div>
              ))}
            </div>
          )}
          {removeStaff.isError && <div className="mt-3"><ErrorState message={errorMessage(removeStaff.error)} /></div>}
          {assignStaff.isSuccess && <p className="alert-success mt-3"><Check size={16} /> Empleado asignado.</p>}
        </section>
      </div>

      {serviceEditor && (
        <Modal
          title={serviceEditor === "new" ? "Crear servicio" : "Editar servicio"}
          description="La duración se expresa en minutos."
          onClose={() => setServiceEditor(null)}
        >
          <form className="form-stack" onSubmit={submitService} noValidate>
            <FormField label="Nombre" registration={serviceForm.register("name")} error={serviceForm.formState.errors.name?.message} />
            <div className="space-y-1.5">
              <label className="form-label" htmlFor="service-description">Descripción (opcional)</label>
              <textarea id="service-description" className="form-input form-textarea" rows={3} {...serviceForm.register("description")} />
              {serviceForm.formState.errors.description && <p className="form-error">{serviceForm.formState.errors.description.message}</p>}
            </div>
            <FormField label="Duración estimada (minutos)" type="number" min={1} registration={serviceForm.register("avg_duration_min", { valueAsNumber: true })} error={serviceForm.formState.errors.avg_duration_min?.message} />
            {saveService.isError && <ErrorState message={errorMessage(saveService.error)} />}
            <div className="modal-actions">
              <button className="button-secondary" type="button" onClick={() => setServiceEditor(null)}>Cancelar</button>
              <button className="button-primary" type="submit" disabled={saveService.isPending}>
                {saveService.isPending && <LoaderCircle className="animate-spin" size={17} />}
                Guardar servicio
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteOpen && (
        <Modal
          title="Desactivar establecimiento"
          description={`¿Desactivar “${establishment.name}”? El historial se conservará.`}
          onClose={() => setDeleteOpen(false)}
        >
          <div className="form-stack">
            <p className="text-sm text-slate-600">No podrás recibir nuevos turnos en este establecimiento. Si existen turnos activos, el servidor impedirá la desactivación.</p>
            {deactivateEstablishment.isError && (
              <ErrorState message={errorMessage(deactivateEstablishment.error, {
                ESTABLISHMENT_HAS_ACTIVE_TICKETS: "No se puede desactivar mientras existan turnos activos. Espera a que se completen, cancelen o venzan.",
              })} />
            )}
            <div className="modal-actions">
              <button className="button-secondary" onClick={() => setDeleteOpen(false)}>Volver</button>
              <button className="button-danger" disabled={deactivateEstablishment.isPending} onClick={() => deactivateEstablishment.mutate()}>
                {deactivateEstablishment.isPending && <LoaderCircle className="animate-spin" size={17} />}
                Desactivar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
