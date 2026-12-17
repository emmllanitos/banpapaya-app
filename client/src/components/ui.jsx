import { useState } from "react";
import { IconEye, IconGoogle } from "./Icons";

// Piezas compartidas de los formularios y pantallas

const ALERT_STYLES = {
  error: "bg-red-50 border-red-200 text-red-700",
  warning: "bg-amber-50 border-amber-200 text-amber-800",
  success: "bg-green-50 border-green-200 text-green-800",
};

export function Alert({ message, type = "error" }) {
  return (
    <div
      className={`border px-4 py-3 rounded-xl mb-4 text-sm ${ALERT_STYLES[type]}`}
      role={type === "error" ? "alert" : "status"}
    >
      {message}
    </div>
  );
}

export function Loading({ label = "Cargando…" }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-slate-500" role="status">
      <Spinner className="w-10 h-10 border-4" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function Spinner({ className = "w-4 h-4 border-2" }) {
  return (
    <span
      className={`inline-block rounded-full border-papaya-200 border-t-papaya-600 animate-spin ${className}`}
      aria-hidden="true"
    />
  );
}

const inputStyle =
  "w-full rounded-xl border border-slate-300 bg-white py-2.5 px-3.5 text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-papaya-500/40 focus:border-papaya-500 disabled:bg-slate-100";

function Label({ id, label, extra }) {
  return (
    <div className="flex justify-between items-baseline mb-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      {extra}
    </div>
  );
}

export function Field({ id, label, extra, ...props }) {
  return (
    <div className="mb-4">
      <Label id={id} label={label} extra={extra} />
      <input id={id} name={id} className={inputStyle} {...props} />
    </div>
  );
}

export function PasswordField({ id, label, extra, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="mb-4">
      <Label id={id} label={label} extra={extra} />
      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          className={`${inputStyle} pr-11`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-slate-700"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          title={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        >
          <IconEye off={visible} />
        </button>
      </div>
    </div>
  );
}

const BUTTON_STYLES = {
  primary:
    "bg-papaya-500 hover:bg-papaya-600 text-white shadow-sm shadow-papaya-500/30",
  secondary: "border border-slate-300 bg-white hover:bg-slate-50 text-slate-800",
  ghost: "text-slate-600 hover:text-slate-900 hover:bg-slate-100",
};

export function Button({
  variant = "primary",
  loading = false,
  loadingText,
  className = "",
  children,
  ...props
}) {
  return (
    <button
      type="button"
      disabled={loading || props.disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    >
      {loading && <Spinner />}
      {loading && loadingText ? loadingText : children}
    </button>
  );
}

export function Divider() {
  return (
    <div className="flex items-center gap-3 my-5 text-xs text-slate-400">
      <span className="flex-1 h-px bg-slate-200" />o<span className="flex-1 h-px bg-slate-200" />
    </div>
  );
}

export function GoogleButton({ loading, onClick, children = "Continuar con Google" }) {
  return (
    <Button
      variant="secondary"
      className="w-full"
      onClick={onClick}
      loading={loading}
      loadingText="Conectando…"
    >
      {!loading && <IconGoogle />}
      {children}
    </Button>
  );
}

// Pasos del ingreso y del registro: 1. tus datos, 2. tu rostro
export function Stepper({ steps, current }) {
  return (
    <ol className="flex items-center gap-2 mb-6" aria-label="Pasos">
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step} className="flex items-center gap-2 flex-1 last:flex-none">
            <span
              className={`grid place-items-center w-7 h-7 shrink-0 rounded-full text-xs font-bold ${
                done
                  ? "bg-hoja-500 text-white"
                  : active
                    ? "bg-papaya-500 text-white"
                    : "bg-slate-200 text-slate-500"
              }`}
              aria-current={active ? "step" : undefined}
            >
              {done ? "✓" : index + 1}
            </span>
            <span
              className={`text-sm whitespace-nowrap ${active ? "font-semibold text-slate-900" : "text-slate-500"}`}
            >
              {step}
            </span>
            {index < steps.length - 1 && <span className="flex-1 h-px bg-slate-200 min-w-4" />}
          </li>
        );
      })}
    </ol>
  );
}
