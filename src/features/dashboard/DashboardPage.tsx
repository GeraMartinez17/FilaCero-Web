import { zodResolver } from "@hookform/resolvers/zod";
import { BarChart3, CalendarDays, CheckCircle2, Clock3, RotateCw, TicketCheck, XCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "../../api/client";
import {
  EmptyState,
  ErrorState,
  EstablishmentSelect,
  LoadingState,
  PageHeading,
} from "../shared/Components";
import { dateInputValue, errorMessage, fetchAllEstablishments } from "../shared/api";
import type { EstablishmentStats } from "../shared/types";

const dateRangeSchema = z
  .object({
    from: z.string().min(1, "Selecciona la fecha inicial."),
    to: z.string().min(1, "Selecciona la fecha final."),
  })
  .refine((value) => value.from <= value.to, {
    path: ["to"],
    message: "La fecha final debe ser igual o posterior a la inicial.",
  });
type DateRange = z.infer<typeof dateRangeSchema>;

function initialRange(): DateRange {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 29);
  return { from: dateInputValue(start), to: dateInputValue(today) };
}

function KpiCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | number;
  icon: typeof BarChart3;
  tone: string;
}) {
  return (
    <article className="kpi-card">
      <span className={`kpi-icon ${tone}`}><Icon size={19} /></span>
      <p>{label}</p>
      <strong>{value}</strong>
    </article>
  );
}

export function DashboardPage() {
  const [selectedId, setSelectedId] = useState<number | "">("");
  const [submittedRange, setSubmittedRange] = useState<DateRange>(initialRange);
  const form = useForm<DateRange>({
    resolver: zodResolver(dateRangeSchema),
    defaultValues: submittedRange,
  });

  const establishmentsQuery = useQuery({
    queryKey: ["establishments", "all"],
    queryFn: fetchAllEstablishments,
  });
  const establishments = establishmentsQuery.data ?? [];
  const establishmentId =
    selectedId || (establishments.length === 1 ? establishments[0].id : "");

  const statsQuery = useQuery({
    queryKey: ["stats", establishmentId, submittedRange.from, submittedRange.to],
    queryFn: async () => {
      const response = await api.get<{ data: EstablishmentStats }>(
        `/establishments/${establishmentId}/stats`,
        { params: submittedRange },
      );
      return response.data.data;
    },
    enabled: establishmentId !== "",
  });

  const submitRange = form.handleSubmit((values) => {
    setSubmittedRange(values);
  });
  const stats = statsQuery.data;
  const dateDescription = `${submittedRange.from} — ${submittedRange.to}`;

  return (
    <div>
      <PageHeading
        title="Panel y estadísticas"
        description="Resumen del desempeño de tus establecimientos."
        action={
          <button
            className="button-secondary"
            disabled={!stats || statsQuery.isFetching}
            onClick={() => void statsQuery.refetch()}
          >
            <RotateCw size={17} className={statsQuery.isFetching ? "animate-spin" : ""} />
            Actualizar
          </button>
        }
      />

      <section className="panel-card dashboard-filters">
        <EstablishmentSelect
          establishments={establishments}
          value={establishmentId}
          onChange={setSelectedId}
        />
        <form className="date-range-form" onSubmit={submitRange} noValidate>
          <div className="filter-field">
            <label className="form-label" htmlFor="stats-from">Desde</label>
            <input id="stats-from" className="form-input" type="date" {...form.register("from")} />
            {form.formState.errors.from && <p className="form-error">{form.formState.errors.from.message}</p>}
          </div>
          <div className="filter-field">
            <label className="form-label" htmlFor="stats-to">Hasta</label>
            <input id="stats-to" className="form-input" type="date" {...form.register("to")} />
            {form.formState.errors.to && <p className="form-error">{form.formState.errors.to.message}</p>}
          </div>
          <button className="button-primary date-filter-button" type="submit">
            <CalendarDays size={17} /> Aplicar fechas
          </button>
        </form>
      </section>

      {establishmentsQuery.isPending ? (
        <LoadingState label="Cargando establecimientos…" />
      ) : establishmentsQuery.isError ? (
        <div className="mt-4"><ErrorState message={errorMessage(establishmentsQuery.error)} onRetry={() => void establishmentsQuery.refetch()} /></div>
      ) : establishments.length === 0 ? (
        <div className="mt-4"><EmptyState title="Aún no tienes establecimientos" description="Crea un establecimiento para consultar sus estadísticas." /></div>
      ) : establishmentId === "" ? (
        <div className="mt-4"><EmptyState title="Selecciona un establecimiento" description="El panel se actualizará al elegir una sucursal." /></div>
      ) : statsQuery.isPending ? (
        <LoadingState label="Calculando estadísticas…" />
      ) : statsQuery.isError ? (
        <div className="mt-4"><ErrorState message={errorMessage(statsQuery.error)} onRetry={() => void statsQuery.refetch()} /></div>
      ) : stats ? (
        <>
          <div className="stats-range">Periodo: {dateDescription}</div>
          <div className="kpi-grid">
            <KpiCard label="Turnos creados" value={stats.totals.created} icon={TicketCheck} tone="kpi-blue" />
            <KpiCard label="Completados" value={stats.totals.completed} icon={CheckCircle2} tone="kpi-green" />
            <KpiCard label="Cancelados" value={stats.totals.cancelled} icon={XCircle} tone="kpi-red" />
            <KpiCard label="Ausentes" value={stats.totals.no_show} icon={CalendarDays} tone="kpi-amber" />
            <KpiCard label="Vencidos" value={stats.totals.expired} icon={Clock3} tone="kpi-slate" />
            <KpiCard label="Espera promedio" value={stats.avg_wait_min === null ? "—" : `${stats.avg_wait_min.toFixed(1)} min`} icon={Clock3} tone="kpi-violet" />
            <KpiCard label="Atención promedio" value={stats.avg_service_min === null ? "—" : `${stats.avg_service_min.toFixed(1)} min`} icon={BarChart3} tone="kpi-teal" />
          </div>

          <div className="charts-grid mt-5">
            <section className="panel-card chart-card">
              <div className="section-title-row">
                <div><h2>Turnos completados por día</h2><p className="table-secondary">Conteo diario en el periodo.</p></div>
              </div>
              {stats.by_day.length === 0 ? (
                <EmptyState title="Sin turnos completados en este periodo" />
              ) : (
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.by_day} margin={{ top: 12, right: 12, left: -18, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip labelFormatter={(value) => `Fecha: ${value}`} />
                      <Bar dataKey="completed" name="Completados" fill="#3478e5" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
            <section className="panel-card chart-card">
              <div className="section-title-row">
                <div><h2>Turnos por servicio</h2><p className="table-secondary">Turnos completados por servicio.</p></div>
              </div>
              {stats.by_service.length === 0 ? (
                <EmptyState title="Sin datos de servicios" />
              ) : (
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.by_service} layout="vertical" margin={{ top: 8, right: 18, left: 16, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="completed" name="Completados" fill="#16a37a" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
