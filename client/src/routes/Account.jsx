import { useLocation, useNavigate } from "react-router";
import { useAuth } from "../context/useAuth";
import PapayaLogo from "../images/papaya.svg";
import {
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconLogout,
  IconPhone,
  IconReceipt,
  IconScanFace,
  IconSend,
} from "../components/Icons";
import { Button } from "../components/ui";
import { firstName, formatCOP, formatTime, greetingFor } from "../lib/format";

// Banco ficticio: saldo y movimientos de demostración
const BALANCE = 2450000;
const MOVEMENTS = [
  { title: "Nómina", detail: "Empresa Ejemplo S.A.S.", amount: 3200000, day: "Hoy" },
  { title: "Supermercado", detail: "Compra con tarjeta", amount: -184500, day: "Ayer" },
  { title: "Servicios públicos", detail: "Pago de energía", amount: -96300, day: "12 dic" },
  { title: "Transferencia recibida", detail: "De Ana María", amount: 150000, day: "10 dic" },
  { title: "Plan de celular", detail: "Recarga", amount: -55000, day: "8 dic" },
];

const ACTIONS = [
  { icon: IconSend, label: "Transferir" },
  { icon: IconReceipt, label: "Pagar servicios" },
  { icon: IconPhone, label: "Recargar celular" },
];

export const Account = () => {
  const { user, faceVerifiedAt, logout } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  const today = new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="flex-1 bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-10">
        {/* Saludo */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm capitalize text-slate-500">{today}</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">
              {greetingFor()}, {firstName(user)} 👋
            </h1>
            {state?.welcome && (
              <p className="mt-2 text-slate-600">¡Bienvenido a Banco Papaya! Tu cuenta y tu rostro quedaron registrados.</p>
            )}
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-sm font-medium text-hoja-600 ring-1 ring-green-200">
            <IconScanFace className="h-4 w-4" />
            Rostro verificado{faceVerifiedAt ? ` a las ${formatTime(faceVerifiedAt)}` : ""}
          </span>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-6">
            {/* Saldo */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-papaya-500 via-papaya-600 to-rose-600 p-7 text-white shadow-xl shadow-papaya-600/20">
              <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10" aria-hidden="true" />
              <div className="relative flex items-start justify-between">
                <div>
                  <p className="text-sm text-white/80">Cuenta de ahorros · •••• 4821</p>
                  <p className="mt-3 text-sm text-white/80">Saldo disponible</p>
                  <p className="mt-1 text-4xl font-extrabold tracking-tight">{formatCOP(BALANCE)}</p>
                </div>
                <img src={PapayaLogo} alt="" className="h-10 w-auto rounded-md bg-white/90 p-1" />
              </div>
              <div className="relative mt-7 grid grid-cols-3 gap-3">
                {ACTIONS.map(({ icon: Icon, label }) => (
                  <button
                    key={label}
                    type="button"
                    title="Función de demostración"
                    className="flex flex-col items-center gap-2 rounded-2xl bg-white/15 px-2 py-3 text-xs font-medium hover:bg-white/25 sm:text-sm"
                  >
                    <Icon className="h-5 w-5" />
                    {label}
                  </button>
                ))}
              </div>
            </section>

            {/* Movimientos */}
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">Últimos movimientos</h2>
                <span className="text-xs text-slate-400">Datos de demostración</span>
              </div>
              <ul className="mt-4 divide-y divide-slate-100">
                {MOVEMENTS.map(({ title, detail, amount, day }) => {
                  const income = amount > 0;
                  return (
                    <li key={title} className="flex items-center gap-4 py-3">
                      <span
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                          income ? "bg-green-50 text-hoja-600" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {income ? <IconArrowDown className="h-5 w-5" /> : <IconArrowUp className="h-5 w-5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900">{title}</p>
                        <p className="truncate text-sm text-slate-500">
                          {detail} · {day}
                        </p>
                      </div>
                      <span className={`font-semibold ${income ? "text-hoja-600" : "text-slate-900"}`}>
                        {income ? "+" : "−"}
                        {formatCOP(Math.abs(amount))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          {/* Seguridad */}
          <aside className="space-y-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">Tu seguridad</h2>
              <ul className="mt-4 space-y-4 text-sm">
                <li className="flex gap-3">
                  <IconCheck className="h-5 w-5 shrink-0 text-hoja-500" />
                  <span>
                    <strong className="block text-slate-900">Ingreso con reconocimiento facial</strong>
                    <span className="text-slate-500">Activo en esta cuenta</span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <IconCheck className="h-5 w-5 shrink-0 text-hoja-500" />
                  <span>
                    <strong className="block text-slate-900">Último ingreso</strong>
                    <span className="text-slate-500">
                      Hoy{faceVerifiedAt ? ` a las ${formatTime(faceVerifiedAt)}` : ""}, verificado con tu rostro
                    </span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <IconCheck className="h-5 w-5 shrink-0 text-hoja-500" />
                  <span className="min-w-0">
                    <strong className="block text-slate-900">Correo</strong>
                    <span className="block truncate text-slate-500">{user.email}</span>
                  </span>
                </li>
              </ul>
              <Button variant="secondary" onClick={handleLogout} className="mt-6 w-full">
                <IconLogout className="h-4 w-4" /> Cerrar sesión
              </Button>
            </section>

            <section className="rounded-3xl border border-dashed border-papaya-300 bg-papaya-50 p-6 text-sm text-papaya-900">
              <p className="font-semibold">Banco ficticio</p>
              <p className="mt-1">
                El saldo y los movimientos son de demostración. Este proyecto muestra el ingreso con
                reconocimiento facial.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
};
