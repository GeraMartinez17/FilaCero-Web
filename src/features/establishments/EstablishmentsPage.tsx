import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRight, Building2, LoaderCircle, Plus, Search } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "../../api/client";
import { FormField } from "../../components/forms/FormField";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  PageHeading,
  Pagination,
} from "../shared/Components";
import { errorMessage, pageSize } from "../shared/api";
import type { Establishment, Page } from "../shared/types";

const establishmentSchema = z.object({
  name: z.string().trim().min(1, "Ingresa el nombre.").max(120),
  address: z.string().trim().min(1, "Ingresa la dirección.").max(255),
  phone: z.string().max(20, "El teléfono no debe superar 20 caracteres."),
  description: z.string().max(500, "La descripción no debe superar 500 caracteres."),
  timezone: z.string().trim().min(1, "Ingresa la zona horaria.").max(40),
});

type EstablishmentValues = z.infer<typeof establishmentSchema>;

const defaults: EstablishmentValues = {
  name: "",
  address: "",
  phone: "",
  description: "",
  timezone: "America/Mexico_City",
};

export function EstablishmentsPage() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const queryClient = useQueryClient();
  const form = useForm<EstablishmentValues>({
    resolver: zodResolver(establishmentSchema),
    defaultValues: defaults,
  });

  const establishmentsQuery = useQuery({
    queryKey: ["establishments", "list", query, page],
    queryFn: async () => {
      const response = await api.get<Page<Establishment>>("/establishments", {
        params: { q: query || undefined, page, per_page: pageSize },
      });
      return response.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (values: EstablishmentValues) => {
      const { phone, description, ...data } = values;
      return api.post("/establishments", {
        ...data,
        phone: phone || null,
        description: description || null,
      });
    },
    onSuccess: async () => {
      setCreateOpen(false);
      form.reset(defaults);
      await queryClient.invalidateQueries({ queryKey: ["establishments"] });
    },
  });

  const submit = form.handleSubmit(async (values) => {
    createMutation.reset();
    try {
      await createMutation.mutateAsync(values);
    } catch {
      return;
    }
  });

  return (
    <div>
      <PageHeading
        title="Establecimientos"
        description="Configura tus sucursales, servicios y personal asignado."
        action={
          <button
            className="button-primary"
            onClick={() => {
              createMutation.reset();
              form.reset(defaults);
              setCreateOpen(true);
            }}
          >
            <Plus size={18} /> Nuevo establecimiento
          </button>
        }
      />

      <section className="panel-card">
        <div className="filters-row">
          <div className="search-field">
            <Search size={18} />
            <input
              aria-label="Buscar establecimiento"
              placeholder="Buscar por nombre o dirección"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        {establishmentsQuery.isPending ? (
          <LoadingState label="Cargando establecimientos…" />
        ) : establishmentsQuery.isError ? (
          <ErrorState
            message={errorMessage(establishmentsQuery.error)}
            onRetry={() => void establishmentsQuery.refetch()}
          />
        ) : establishmentsQuery.data.data.length === 0 ? (
          <EmptyState
            title="No hay establecimientos"
            description="Crea tu primer establecimiento para comenzar a operar."
          />
        ) : (
          <div className="establishment-grid">
            {establishmentsQuery.data.data.map((establishment) => (
              <article className="establishment-card" key={establishment.id}>
                <div className="establishment-card-top">
                  <span className="card-icon"><Building2 size={20} /></span>
                  <span className={`status-pill ${establishment.is_active ? "status-good" : "status-muted"}`}>
                    {establishment.is_active ? "Activo" : "Desactivado"}
                  </span>
                </div>
                <h2>{establishment.name}</h2>
                <p className="text-sm text-slate-500">{establishment.address}</p>
                <p className="table-secondary mt-2">
                  {establishment.phone || "Sin teléfono"} · {establishment.timezone}
                </p>
                <Link
                  className="button-secondary mt-5 w-full justify-center"
                  to={`/establishments/${establishment.id}`}
                >
                  Administrar <ArrowUpRight size={17} />
                </Link>
              </article>
            ))}
          </div>
        )}
        <Pagination meta={establishmentsQuery.data?.meta} onChange={setPage} />
      </section>

      {createOpen && (
        <Modal
          title="Crear establecimiento"
          description="Agrega la información de la nueva sucursal."
          onClose={() => setCreateOpen(false)}
        >
          <form className="form-stack" onSubmit={submit} noValidate>
            <FormField label="Nombre" registration={form.register("name")} error={form.formState.errors.name?.message} />
            <FormField label="Dirección" registration={form.register("address")} error={form.formState.errors.address?.message} />
            <FormField label="Teléfono (opcional)" type="tel" registration={form.register("phone")} error={form.formState.errors.phone?.message} />
            <div className="space-y-1.5">
              <label className="form-label" htmlFor="est-description">Descripción (opcional)</label>
              <textarea id="est-description" className="form-input form-textarea" rows={3} {...form.register("description")} />
              {form.formState.errors.description && <p className="form-error">{form.formState.errors.description.message}</p>}
            </div>
            <FormField label="Zona horaria" placeholder="America/Mexico_City" registration={form.register("timezone")} error={form.formState.errors.timezone?.message} />
            {createMutation.isError && <ErrorState message={errorMessage(createMutation.error)} />}
            <div className="modal-actions">
              <button className="button-secondary" type="button" onClick={() => setCreateOpen(false)}>Cancelar</button>
              <button className="button-primary" type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending && <LoaderCircle className="animate-spin" size={17} />}
                Crear establecimiento
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
