import { Filter, RotateCw } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import {
  EmptyState,
  ErrorState,
  EstablishmentSelect,
  LoadingState,
  PageHeading,
  Pagination,
} from "../shared/Components";
import { errorMessage, fetchAllEstablishments, fetchServices, formatDateTime, pageSize, statusLabel } from "../shared/api";
import type { Page, Service, Ticket, TicketStatus } from "../shared/types";

const ticketStatuses: TicketStatus[] = [
  "waiting",
  "called",
  "in_service",
  "completed",
  "cancelled",
  "no_show",
  "expired",
];

function serviceName(service: Ticket["service"]): string {
  return typeof service === "string" ? service : service.name;
}

export function HistoryPage() {
  const [selectedId, setSelectedId] = useState<number | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState<TicketStatus | "">("");
  const [serviceId, setServiceId] = useState<number | "">("");
  const [page, setPage] = useState(1);

  const establishmentsQuery = useQuery({
    queryKey: ["establishments", "all"],
    queryFn: fetchAllEstablishments,
  });
  const establishments = establishmentsQuery.data ?? [];
  const establishmentId =
    selectedId || (establishments.length === 1 ? establishments[0].id : "");
  const selectedEstablishment = establishments.find(
    (establishment) => establishment.id === establishmentId,
  );

  const servicesQuery = useQuery({
    queryKey: ["establishments", establishmentId, "history-services"],
    queryFn: () => fetchServices(establishmentId as number),
    enabled: establishmentId !== "",
  });
  const rangeInvalid = Boolean(from && to && from > to);
  const ticketsQuery = useQuery({
    queryKey: ["history", establishmentId, from, to, status, serviceId, page],
    queryFn: async () => {
      const response = await api.get<Page<Ticket>>(
        `/establishments/${establishmentId}/tickets`,
        {
          params: {
            from: from || undefined,
            to: to || undefined,
            status: status || undefined,
            service_id: serviceId || undefined,
            page,
            per_page: pageSize,
          },
        },
      );
      return response.data;
    },
    enabled: establishmentId !== "" && !rangeInvalid,
  });

  const resetPage = () => setPage(1);

  return (
    <div>
      <PageHeading
        title="Historial de turnos"
        description="Consulta los turnos del establecimiento y filtra por fecha, estado o servicio."
        action={
          <button
            className="button-secondary"
            disabled={!ticketsQuery.data || ticketsQuery.isFetching}
            onClick={() => void ticketsQuery.refetch()}
          >
            <RotateCw size={17} className={ticketsQuery.isFetching ? "animate-spin" : ""} />
            Actualizar
          </button>
        }
      />

      <section className="panel-card">
        <div className="history-filters">
          <EstablishmentSelect
            establishments={establishments}
            value={establishmentId}
            onChange={(id) => {
              setSelectedId(id);
              setServiceId("");
              resetPage();
            }}
          />
          <div className="filter-field">
            <label className="form-label" htmlFor="history-from">Desde</label>
            <input id="history-from" className="form-input" type="date" value={from} onChange={(event) => {
              setFrom(event.target.value);
              resetPage();
            }} />
          </div>
          <div className="filter-field">
            <label className="form-label" htmlFor="history-to">Hasta</label>
            <input id="history-to" className="form-input" type="date" value={to} onChange={(event) => {
              setTo(event.target.value);
              resetPage();
            }} />
          </div>
          <div className="filter-field">
            <label className="form-label" htmlFor="history-status">Estado</label>
            <select id="history-status" className="form-input" value={status} onChange={(event) => {
              setStatus(event.target.value as TicketStatus | "");
              resetPage();
            }}>
              <option value="">Todos los estados</option>
              {ticketStatuses.map((item) => <option value={item} key={item}>{statusLabel(item)}</option>)}
            </select>
          </div>
          <div className="filter-field">
            <label className="form-label" htmlFor="history-service">Servicio</label>
            <select id="history-service" className="form-input" value={serviceId} onChange={(event) => {
              setServiceId(event.target.value ? Number(event.target.value) : "");
              resetPage();
            }} disabled={establishmentId === "" || servicesQuery.isPending}>
              <option value="">Todos los servicios</option>
              {servicesQuery.data?.map((service: Service) => (
                <option key={service.id} value={service.id}>{service.name}</option>
              ))}
            </select>
          </div>
        </div>

        {rangeInvalid && <ErrorState message="La fecha “Desde” no puede ser posterior a “Hasta”." />}
        {establishmentsQuery.isPending ? (
          <LoadingState label="Cargando establecimientos…" />
        ) : establishmentsQuery.isError ? (
          <ErrorState message={errorMessage(establishmentsQuery.error)} onRetry={() => void establishmentsQuery.refetch()} />
        ) : establishments.length === 0 ? (
          <EmptyState title="No hay establecimientos disponibles" />
        ) : establishmentId === "" ? (
          <EmptyState title="Selecciona un establecimiento" description="El historial se cargará al elegir una sucursal." />
        ) : ticketsQuery.isPending ? (
          <LoadingState label="Cargando historial…" />
        ) : ticketsQuery.isError ? (
          <ErrorState message={errorMessage(ticketsQuery.error)} onRetry={() => void ticketsQuery.refetch()} />
        ) : ticketsQuery.data.data.length === 0 ? (
          <EmptyState title="No hay turnos con estos filtros" description="Ajusta el rango de fechas o los filtros seleccionados." />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Turno</th><th>Cliente</th><th>Servicio</th><th>Estado</th><th>Creado</th><th>Atendió</th></tr>
              </thead>
              <tbody>
                {ticketsQuery.data.data.map((ticket) => (
                  <tr key={ticket.id}>
                    <td><span className="ticket-code ticket-code-small">{ticket.code}</span></td>
                    <td className="table-primary">{ticket.client_name || "—"}</td>
                    <td>{serviceName(ticket.service)}</td>
                    <td><span className={`status-pill status-${ticket.status}`}>{statusLabel(ticket.status)}</span></td>
                    <td>{formatDateTime(ticket.created_at, selectedEstablishment?.timezone)}</td>
                    <td>{ticket.attended_by_name || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {ticketsQuery.isError && <p className="table-secondary mt-2"><Filter size={14} className="inline" /> Los filtros se envían al servidor junto con la página solicitada.</p>}
        <Pagination meta={ticketsQuery.data?.meta} onChange={setPage} />
      </section>
    </div>
  );
}
