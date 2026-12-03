export type PageMeta = {
  page: number;
  per_page: number;
  total: number;
  last_page: number;
};

export type Page<T> = {
  data: T[];
  meta: PageMeta;
};

export type User = {
  id: number;
  name: string;
  email: string;
  role: "admin" | "employee" | "client";
  phone: string | null;
  is_active: boolean;
  created_at?: string;
};

export type Service = {
  id: number;
  establishment_id: number;
  name: string;
  description: string | null;
  avg_duration_min: number;
  is_active: boolean;
};

export type Establishment = {
  id: number;
  name: string;
  description: string | null;
  address: string;
  phone: string | null;
  timezone: string;
  accepting_tickets: boolean;
  is_active: boolean;
  services?: Service[];
};

export type StaffAssignment = {
  user_id: number;
  employee_name: string;
};

export type TicketStatus =
  | "waiting"
  | "called"
  | "in_service"
  | "completed"
  | "cancelled"
  | "no_show"
  | "expired";

export type Ticket = {
  id: number;
  number: number;
  code: string;
  status: TicketStatus;
  queue_date: string;
  client_name?: string;
  establishment?: { id: number; name: string };
  service: Service | string;
  position: number | null;
  people_ahead: number | null;
  estimated_wait_min: number | null;
  created_at: string;
  called_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  cancelled_at: string | null;
  attended_by_name: string | null;
};

export type QueueTicket = {
  id: number;
  code: string;
  status: "called" | "in_service";
  client_name: string;
  service: string;
  attended_by_user_id: number;
  attended_by_name: string;
};

export type WaitingTicket = {
  id: number;
  code: string;
  status: "waiting";
  client_name: string;
  service: string;
  waiting_since: string;
};

export type EstablishmentQueue = {
  in_attention: QueueTicket[];
  waiting: WaitingTicket[];
  totals: { waiting: number; in_attention: number };
};

export type EstablishmentStats = {
  range: { from: string; to: string };
  totals: {
    created: number;
    completed: number;
    cancelled: number;
    no_show: number;
    expired: number;
  };
  avg_wait_min: number | null;
  avg_service_min: number | null;
  by_day: { date: string; completed: number }[];
  by_service: { service_id: number; name: string; completed: number }[];
};
