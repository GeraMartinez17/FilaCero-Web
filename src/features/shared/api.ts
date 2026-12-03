import { api, parseApiError } from "../../api/client";
import type { Establishment, Page, Service, User } from "./types";

export const pageSize = 20;

export function errorMessage(
  error: unknown,
  messages: Record<string, string> = {},
): string {
  const parsed = parseApiError(error);
  if (messages[parsed.code]) return messages[parsed.code];
  if (parsed.code === "NETWORK_ERROR") {
    return "No se pudo conectar con el servidor. Inténtalo de nuevo.";
  }
  return parsed.message;
}

export async function fetchAllPages<T>(
  path: string,
  params: Record<string, string | number | boolean> = {},
): Promise<T[]> {
  const firstPage = await api.get<Page<T>>(path, {
    params: { ...params, page: 1, per_page: 50 },
  });
  const items = [...firstPage.data.data];
  const lastPage = firstPage.data.meta.last_page;

  for (let page = 2; page <= lastPage; page += 1) {
    const response = await api.get<Page<T>>(path, {
      params: { ...params, page, per_page: 50 },
    });
    items.push(...response.data.data);
  }
  return items;
}

export async function fetchAllEstablishments(): Promise<Establishment[]> {
  return fetchAllPages<Establishment>("/establishments");
}

export async function fetchActiveEmployees(): Promise<User[]> {
  return fetchAllPages<User>("/users", { is_active: true });
}

export async function fetchServices(establishmentId: number): Promise<Service[]> {
  const response = await api.get<{ data: Service[] }>(
    `/establishments/${establishmentId}/services`,
    { params: { include_inactive: true } },
  );
  return response.data.data;
}

export function formatDateTime(
  value: string | null | undefined,
  timezone?: string,
): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  };
  if (timezone) options.timeZone = timezone;
  return new Intl.DateTimeFormat("es-MX", options).format(date);
}

export function dateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    waiting: "En espera",
    called: "Llamado",
    in_service: "En atención",
    completed: "Completado",
    cancelled: "Cancelado",
    no_show: "Ausente",
    expired: "Vencido",
  };
  return labels[status] ?? status;
}
