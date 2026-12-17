import { Link } from "react-router";
import PapayaLogo from "../images/papaya.svg";
import {
  IconArrowRight,
  IconCard,
  IconCheck,
  IconCpu,
  IconLock,
  IconScanFace,
  IconShield,
  IconTrend,
  IconWallet,
} from "../components/Icons";

const PRODUCTS = [
  {
    icon: IconCard,
    title: "Tarjetas de crédito",
    text: "Beneficios y recompensas que te encantarán, sin cuota de manejo el primer año.",
  },
  {
    icon: IconWallet,
    title: "Ahorro y depósitos",
    text: "Los mejores intereses para tus ahorros y CDT, con retiros cuando los necesites.",
  },
  {
    icon: IconTrend,
    title: "Préstamos",
    text: "Soluciones de crédito para cada necesidad, con cuotas que se ajustan a ti.",
  },
];

const STEPS = [
  {
    icon: IconScanFace,
    title: "Registras tu rostro",
    text: "Al abrir la cuenta, la cámara toma 100 fotos de tu cara en unos 10 segundos.",
  },
  {
    icon: IconCpu,
    title: "Creamos tu huella facial",
    text: "Dos redes neuronales de OpenCV convierten tu rostro en una huella de 128 números. Guardamos solo las huellas, nunca tus fotos.",
  },
  {
    icon: IconLock,
    title: "Ingresas en dos pasos",
    text: "Primero tu contraseña o Google; luego una foto. Si tu rostro no coincide, no entras.",
  },
];

function CardMockup() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div
        className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-tr from-papaya-200 via-amber-100 to-rose-100 blur-2xl"
        aria-hidden="true"
      />

      {/* Tarjeta */}
      <div className="relative aspect-[1.586] -rotate-3 rounded-3xl bg-gradient-to-br from-papaya-500 via-papaya-600 to-rose-600 p-6 text-white shadow-2xl shadow-papaya-600/30 sm:p-7">
        <div className="flex items-start justify-between">
          <img src={PapayaLogo} alt="" className="h-10 w-auto rounded-md bg-white/90 p-1" />
          <span className="text-sm font-semibold tracking-wide text-white/90">Papaya Oro</span>
        </div>
        <div className="mt-6 h-9 w-12 rounded-md bg-gradient-to-br from-amber-200 to-amber-400" aria-hidden="true" />
        <p className="mt-5 font-mono text-lg tracking-[0.2em] sm:text-xl">•••• •••• •••• 4821</p>
        <div className="mt-3 flex justify-between text-xs uppercase tracking-wider text-white/80">
          <span>Tu nombre aquí</span>
          <span>12/30</span>
        </div>
      </div>

      {/* Aviso de verificación */}
      <div className="absolute -bottom-6 -left-2 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-lg sm:-left-8">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-hoja-500 text-white">
          <IconCheck className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-900">Rostro verificado</p>
          <p className="text-xs text-slate-500">Ingreso seguro en 2 pasos</p>
        </div>
      </div>
    </div>
  );
}

export const Home = () => {
  return (
    <>
      {/* Portada */}
      <section className="relative overflow-hidden bg-gradient-to-b from-papaya-50 to-white">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-papaya-200 bg-white px-3 py-1 text-xs font-semibold text-papaya-700">
              🎓 Proyecto universitario · banco ficticio
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Tu banco, protegido <span className="text-papaya-500">por tu rostro</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600">
              En Banco Papaya entras con tu contraseña y tu cara. Aunque alguien conozca tu clave, sin tu
              rostro no puede abrir tu cuenta.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-papaya-500 px-6 py-3 font-semibold text-white shadow-lg shadow-papaya-500/30 hover:bg-papaya-600"
              >
                Abrir mi cuenta <IconArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 hover:bg-slate-50"
              >
                Ya tengo cuenta
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              {["Sin cuota de manejo", "Abre tu cuenta en minutos", "Ingreso con tu rostro"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <IconCheck className="h-4 w-4 text-hoja-500" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <CardMockup />
        </div>
      </section>

      {/* Productos */}
      <section id="productos" className="mx-auto w-full max-w-6xl px-4 py-20">
        <p className="text-sm font-semibold uppercase tracking-wider text-papaya-600">Productos</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Todo lo que necesitas, en un solo lugar</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PRODUCTS.map(({ icon: Icon, title, text }) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-papaya-100 text-papaya-600">
                <Icon className="h-6 w-6" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-slate-600">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Seguridad */}
      <section id="seguridad" className="bg-slate-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-papaya-400">
              <IconShield className="h-4 w-4" /> Seguridad
            </p>
            <h2 className="mt-2 text-3xl font-bold">¿Cómo funciona el ingreso con tu rostro?</h2>
            <p className="mt-3 text-slate-400">
              Es el corazón de este proyecto: un modelo de visión por computador que reconoce a cada cliente.
            </p>
          </div>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="relative rounded-2xl border border-white/10 bg-white/5 p-6">
                <span className="absolute right-6 top-5 text-5xl font-extrabold text-white/10">{index + 1}</span>
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-papaya-500 text-white">
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-slate-400">{text}</p>
              </li>
            ))}
          </ol>
          <ul className="mt-10 flex flex-wrap gap-2 text-xs font-semibold">
            {["React", "Firebase Auth", "FastAPI", "OpenCV 5", "YuNet + SFace"].map((t) => (
              <li key={t} className="rounded-full border border-white/15 px-3 py-1 text-slate-300">
                {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Llamado final */}
      <section className="mx-auto w-full max-w-6xl px-4 py-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-r from-papaya-500 to-rose-500 p-10 text-white md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Abre tu cuenta en un par de minutos</h2>
            <p className="mt-2 text-white/85">Solo necesitas un correo, una contraseña y tu cámara.</p>
          </div>
          <Link
            to="/register"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3 font-semibold text-papaya-700 hover:bg-papaya-50"
          >
            Empezar ahora <IconArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
};
