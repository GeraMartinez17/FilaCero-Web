import type { InputHTMLAttributes } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

type FormFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
  label: string;
  error?: string;
  registration?: UseFormRegisterReturn;
};

export function FormField({
  label,
  error,
  registration,
  id,
  ...inputProps
}: FormFieldProps) {
  const fieldId = id ?? inputProps.name;
  return (
    <div className="space-y-1.5">
      <label className="form-label" htmlFor={fieldId}>
        {label}
      </label>
      <input
        {...registration}
        {...inputProps}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        className={`form-input ${error ? "form-input-error" : ""}`}
      />
      {error && (
        <p className="form-error" id={`${fieldId}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
