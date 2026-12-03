import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  CircleAlert,
  Clock3,
  LoaderCircle,
  Megaphone,
  Play,
  Power,
  RotateCw,
  UserRoundX,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "../../api/client";
import { FormField } from "../../components/forms/FormField";
import {
  EmptyState,
  ErrorState,
  EstablishmentSelect,
  LoadingState,
  Modal,
  PageHeading,
} from "../shared/Components";
import { errorMessage, fetchAllEstablishments, formatDateTime } from "../shared/api";
import type {
  EstablishmentQueue,
  QueueTicket,
  WaitingTicket,
} from "../shared/types";

const cancelSchema = z.object({
  reason: z.string().max(255, "El motivo no debe superar 255 caracteres."),
});
type CancelValues = z.infer<typeof cancelSchema>;

const queueErrors: Record<string, string> = {
  QUEUE_EMPTY: "No hay turnos en espera para llamar.",
  STAFF_ALREADY_ATTENDING: "Ya tienes un turno llamado o en atención. Finalízalo antes de llamar a otro.",
  INVALID_STATE: "El turno cambió de estado y ya no permite esta acción. Actualiza la fila.",
};

function QueueActionButtons({
  ticket,
  onCancel,
  onAction,
  busy,
}: {
  ticket: QueueTicket;
  onCancel: (ticket: QueueTicket) => void;
  onAction: (ticketId: number, action: "start" | "no-show" | "complete") => void;
  busy: boolean;
}) {
  if (ticket.status === "called") {
    return (
      <div className="queue-actions">
        <button className="button-primary button-small" disabled={busy} onClick={() => onAction(ticket.id, "start")}>
          <Play size={15} /> Iniciar atención
        </button>
        <button className="button-secondary button-small" disabled={busy} onClick={() => onAction(ticket.id, "no-show")}>
          <UserRoundX size={15} /> Ausente
        </button>
        <button className="button-danger button-small" disabled={busy} onClick={() => onCancel(ticket)}>
          <XCircle size={15} /> Cancelar
        </button>
      </div>
    );
  }
  return (
    <button className="button-primary button-small" disabled={busy} onClick={() => onAction(ticket.id, "complete")}>
      <Check size={15} /> Finalizar atención
    </button>
  );
}

export function QueuePage() {
  const [selectedId, setSelectedId] = useState<number | "">("");
  const [cancelTicket, setCancelTicket] = useState<QueueTicket | WaitingTicket | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [lastCalled, setLastCalled] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const cancelForm = useForm<CancelValues>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: "" },
  });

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

  const queueQuery = useQuery({
    queryKey: ["queue", establishmentId],
    queryFn: async () => {
      const response = await api.get<{ data: EstablishmentQueue }>(
        `/establishments/${establishmentId}/queue`,
      );
      return response.data.data;
    },
    enabled: establishmentId !== "",
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

  const invalidateQueue = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["queue", establishmentId] }),
      queryClient.invalidateQueries({ queryKey: ["establishments", "all"] }),
      queryClient.invalidateQueries({ queryKey: ["establishments", "list"] }),
      queryClient.invalidateQueries({
        queryKey: ["establishments", "detail", establishmentId],
      }),
    ]);
  };
  const acceptingMutation = useMutation({
    mutationFn: (accepting: boolean) =>
      api.patch(`/establishments/${establishmentId}/accepting`, {
        accepting_tickets: accepting,
      }),
    onSuccess: invalidateQueue,
    onError: (error) => setActionError(errorMessage(error)),
  });
  const callNextMutation = useMutation({
    mutationFn: () =>
      api.post<{ data: { code?: string } }>(
        `/establishments/${establishmentId}/queue/call-next`,
      ),
    onSuccess: async (response) => {
      setActionError(null);
      setLastCalled(response.data.data.code ?? "El siguiente cliente");
      await invalidateQueue();
    },
    onError: (error) => {
      setLastCalled(null);
      setActionError(errorMessage(error, queueErrors));
    },
  });
  const ticketActionMutation = useMutation({
    mutationFn: ({
      ticketId,
      action,
    }: {
      ticketId: number;
      action: "start" | "no-show" | "complete";
    }) => api.post(`/tickets/${ticketId}/${action}`),
    onSuccess: async () => {
      setActionError(null);
      await invalidateQueue();
    },
    onError: (error) => setActionError(errorMessage(error, queueErrors)),
  });
  const cancelMutation = useMutation({
    mutationFn: ({ ticketId, reason }: { ticketId: number; reason: string }) =>
      api.patch(`/tickets/${ticketId}/cancel`, reason ? { reason } : {}),
    onSuccess: async () => {
      setCancelTicket(null);
      cancelForm.reset({ reason: "" });
      setActionError(null);
      await invalidateQueue();
    },
    onError: (error) => setActionError(errorMessage(error, queueErrors)),
  });

  const submitCancel = cancelForm.handleSubmit(async ({ reason }) => {
    if (!cancelTicket) return;
    cancelMutation.reset();
    try {
      await cancelMutation.mutateAsync({ ticketId: cancelTicket.id, reason });
    } catch {
      return;
    }
  });
  const actionBusy = ticketActionMutation.isPending || cancelMutation.isPending;

  return (
    <div>
      <PageHeading
        title="Fila en vivo"
        description="Opera la fila del día y administra la recepción de turnos."
        action={
          <button
            className="button-secondary"
            disabled={establishmentId === "" || queueQuery.isFetching}
            onClick={() => void queueQuery.refetch()}
          >
            <RotateCw size={17} className={queueQuery.isFetching ? "animate-spin" : ""} />
            Actualizar
          </button>
        }
      />

      <section className="panel-card queue-toolbar">
        {establishmentsQuery.isPending ? (
          <LoadingState label="Cargando establecimientos…" />
        ) : establishmentsQuery.isError ? (
          <ErrorState
            message={errorMessage(establishmentsQuery.error)}
            onRetry={() => void establishmentsQuery.refetch()}
          />
        ) : establishments.length === 0 ? (
          <EmptyState title="No hay establecimientos disponibles" description="No tienes establecimientos propios o asignados." />
        ) : (
          <>
            <EstablishmentSelect
              establishments={establishments}
              value={establishmentId}
              onChange={(id) => {
                setSelectedId(id);
                setActionError(null);
                setLastCalled(null);
              }}
            />
            {selectedEstablishment && (
              <div className="accepting-control">
                <div>
                  <p className="table-primary">Recepción de turnos</p>
                  <p className="table-secondary">
                    {selectedEstablishment.accepting_tickets
                      ? "Abierta: se aceptan nuevos turnos."
                      : "Cerrada: no se aceptan nuevos turnos."}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={selectedEstablishment.accepting_tickets}
                  aria-label={selectedEstablishment.accepting_tickets ? "Cerrar recepción" : "Abrir recepción"}
                  className={`switch ${selectedEstablishment.accepting_tickets ? "switch-on" : ""}`}
                  disabled={acceptingMutation.isPending}
                  onClick={() => {
                    setActionError(null);
                    acceptingMutation.mutate(!selectedEstablishment.accepting_tickets);
                  }}
                >
                  <span />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {actionError && <div className="mt-4"><ErrorState message={actionError} /></div>}
      {acceptingMutation.isError && !actionError && (
        <div className="mt-4"><ErrorState message={errorMessage(acceptingMutation.error)} /></div>
      )}

      {establishmentId !== "" && (
        <>
          {queueQuery.isPending ? (
            <LoadingState label="Cargando la fila…" />
          ) : queueQuery.isError && !queueQuery.data ? (
            <div className="mt-5">
              <ErrorState message={errorMessage(queueQuery.error)} onRetry={() => void queueQuery.refetch()} />
            </div>
          ) : queueQuery.data ? (
            <>
              <div className="queue-summary-row">
                <div className="queue-summary">
                  <span className="summary-number">{queueQuery.data.totals.waiting}</span>
                  <span>En espera</span>
                </div>
                <div className="queue-summary">
                  <span className="summary-number">{queueQuery.data.totals.in_attention}</span>
                  <span>En atención</span>
                </div>
                <button
                  className="button-primary call-next-button"
                  disabled={
                    callNextMutation.isPending ||
                    queueQuery.data.totals.waiting === 0
                  }
                  onClick={() => {
                    setActionError(null);
                    setLastCalled(null);
                    callNextMutation.mutate();
                  }}
                >
                  {callNextMutation.isPending ? (
                    <LoaderCircle className="animate-spin" size={19} />
                  ) : (
                    <Megaphone size={19} />
                  )}
                  Llamar al siguiente
                </button>
              </div>
              {lastCalled && (
                <p className="alert-success mt-4" role="status">
                  <Check size={17} /> Turno {lastCalled} llamado.
                </p>
              )}
              {queueQuery.isRefetchError && (
                <div className="mt-4">
                  <ErrorState message={`No se pudo actualizar la fila: ${errorMessage(queueQuery.error)}`} />
                </div>
              )}

              <section className="panel-card mt-5">
                <div className="section-title-row">
                  <div>
                    <h2>En atención</h2>
                    <p className="table-secondary">Turnos llamados o actualmente atendidos.</p>
                  </div>
                  <span className="count-badge">{queueQuery.data.in_attention.length}</span>
                </div>
                {queueQuery.data.in_attention.length === 0 ? (
                  <EmptyState title="No hay turnos en atención" description="Llama al siguiente cliente para comenzar." />
                ) : (
                  <div className="attention-grid">
                    {queueQuery.data.in_attention.map((ticket) => (
                      <article className="attention-card" key={ticket.id}>
                        <div className="attention-card-head">
                          <span className="ticket-code">{ticket.code}</span>
                          <span className={`status-pill ${ticket.status === "called" ? "status-warn" : "status-blue"}`}>
                            {ticket.status === "called" ? "Llamado" : "En atención"}
                          </span>
                        </div>
                        <h3>{ticket.client_name}</h3>
                        <p className="muted">{ticket.service}</p>
                        <div className="attendant-line">
                          <span>Atiende</span>
                          <strong>{ticket.attended_by_name}</strong>
                        </div>
                        <QueueActionButtons
                          ticket={ticket}
                          onCancel={(item) => {
                            cancelMutation.reset();
                            cancelForm.reset({ reason: "" });
                            setCancelTicket(item);
                          }}
                          onAction={(ticketId, action) => {
                            setActionError(null);
                            ticketActionMutation.mutate({ ticketId, action });
                          }}
                          busy={actionBusy}
                        />
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="panel-card mt-5">
                <div className="section-title-row">
                  <div>
                    <h2>En espera</h2>
                    <p className="table-secondary">Orden FIFO · actualización automática cada 5 segundos.</p>
                  </div>
                  <span className="count-badge">{queueQuery.data.waiting.length}</span>
                </div>
                {queueQuery.data.waiting.length === 0 ? (
                  <EmptyState title="La fila está vacía" description="Los nuevos turnos aparecerán aquí." />
                ) : (
                  <div className="table-scroll">
                    <table className="data-table queue-table">
                      <thead>
                        <tr><th>Turno</th><th>Cliente</th><th>Servicio</th><th>Hora de llegada</th><th /></tr>
                      </thead>
                      <tbody>
                        {queueQuery.data.waiting.map((ticket) => (
                          <tr key={ticket.id}>
                            <td><span className="ticket-code ticket-code-small">{ticket.code}</span></td>
                            <td className="table-primary">{ticket.client_name}</td>
                            <td>{ticket.service}</td>
                            <td><span className="time-cell"><Clock3 size={15} /> {formatDateTime(ticket.waiting_since, selectedEstablishment?.timezone)}</span></td>
                            <td className="text-right">
                              <button className="button-danger button-small" disabled={cancelMutation.isPending} onClick={() => {
                                cancelMutation.reset();
                                cancelForm.reset({ reason: "" });
                                setCancelTicket(ticket);
                              }}>
                                <XCircle size={15} /> Cancelar
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </>
      )}

      {cancelTicket && (
        <Modal
          title="Cancelar turno"
          description={`Cancelar el turno ${cancelTicket.code} de ${cancelTicket.client_name}.`}
          onClose={() => setCancelTicket(null)}
        >
          <form className="form-stack" onSubmit={submitCancel} noValidate>
            <div className="notice-box notice-warning">
              <CircleAlert size={18} />
              <span>Esta acción cambia el estado del turno y no se puede deshacer.</span>
            </div>
            <FormField
              label="Motivo (opcional)"
              placeholder="Escribe un motivo breve"
              registration={cancelForm.register("reason")}
              error={cancelForm.formState.errors.reason?.message}
            />
            {cancelMutation.isError && <ErrorState message={errorMessage(cancelMutation.error, queueErrors)} />}
            <div className="modal-actions">
              <button className="button-secondary" type="button" onClick={() => setCancelTicket(null)}>Volver</button>
              <button className="button-danger" type="submit" disabled={cancelMutation.isPending}>
                {cancelMutation.isPending ? <LoaderCircle className="animate-spin" size={17} /> : <Power size={17} />}
                Confirmar cancelación
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
