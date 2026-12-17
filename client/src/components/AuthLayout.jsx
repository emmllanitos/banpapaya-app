import { IconCheck, IconLock, IconScanFace } from "./Icons";

// Pantallas de ingreso y registro: panel de marca a la izquierda y formulario a la derecha
export function AuthLayout({ title, subtitle, aside, children }) {
  return (
    <div className="flex flex-1 bg-slate-50">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1fr_minmax(0,28rem)] lg:items-center lg:py-16">
        <aside className="relative hidden overflow-hidden rounded-3xl bg-gradient-to-br from-papaya-500 via-papaya-600 to-rose-600 p-10 text-white lg:block">
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10" aria-hidden="true" />
          <div className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-white/10" aria-hidden="true" />
          <div className="relative">{aside}</div>
        </aside>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {children}
        </section>
      </div>
    </div>
  );
}

export function AsideSteps({ heading, steps }) {
  const icons = [IconLock, IconScanFace, IconCheck];
  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-wider text-white/80">Ingreso seguro</p>
      <h2 className="mt-2 text-3xl font-bold leading-tight">{heading}</h2>
      <ol className="mt-8 space-y-5">
        {steps.map(([titulo, texto], index) => {
          const Icon = icons[index];
          return (
            <li key={titulo} className="flex gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15">
                <Icon />
              </span>
              <div>
                <p className="font-semibold">{titulo}</p>
                <p className="text-sm text-white/80">{texto}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
