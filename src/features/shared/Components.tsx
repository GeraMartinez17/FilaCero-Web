import { AlertCircle, ChevronLeft, ChevronRight, LoaderCircle, X } from "lucide-react";
import type { ReactNode } from "react";
import type { PageMeta } from "./types";

export function PageHeading({
  eyebrow = "FILACERO",
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function LoadingState({ label = "Cargando…" }: { label?: string }) {
  return (
    <div className="state-box" role="status">
      <LoaderCircle className="animate-spin text-blue-600" size={22} />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="alert-error" role="alert">
      <AlertCircle size={18} />
      <span>{message}</span>
      {onRetry && (
        <button className="text-link ml-auto" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="empty-state">
      <p className="font-semibold text-slate-700">{title}</p>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
    </div>
  );
}

export function Pagination({
  meta,
  onChange,
}: {
  meta: PageMeta | undefined;
  onChange: (page: number) => void;
}) {
  if (!meta || meta.last_page <= 1) return null;
  return (
    <div className="pagination">
      <span>
        Página {meta.page} de {meta.last_page} · {meta.total} resultados
      </span>
      <div className="flex gap-2">
        <button
          className="button-secondary"
          disabled={meta.page <= 1}
          onClick={() => onChange(meta.page - 1)}
          aria-label="Página anterior"
        >
          <ChevronLeft size={17} /> Anterior
        </button>
        <button
          className="button-secondary"
          disabled={meta.page >= meta.last_page}
          onClick={() => onChange(meta.page + 1)}
          aria-label="Página siguiente"
        >
          Siguiente <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

export function Modal({
  title,
  description,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section
        className={`modal-card ${wide ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-heading">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Cerrar">
            <X size={19} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function EstablishmentSelect({
  establishments,
  value,
  onChange,
  label = "Establecimiento",
}: {
  establishments: { id: number; name: string }[];
  value: number | "";
  onChange: (id: number | "") => void;
  label?: string;
}) {
  return (
    <div className="filter-field">
      <label className="form-label" htmlFor="establishment-select">
        {label}
      </label>
      <select
        id="establishment-select"
        className="form-input"
        value={value}
        onChange={(event) =>
          onChange(event.target.value ? Number(event.target.value) : "")
        }
      >
        <option value="">Selecciona un establecimiento</option>
        {establishments.map((establishment) => (
          <option key={establishment.id} value={establishment.id}>
            {establishment.name}
          </option>
        ))}
      </select>
    </div>
  );
}

