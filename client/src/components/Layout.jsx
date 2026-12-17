import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useAuth } from "../context/useAuth";
import { Logo } from "./Logo";
import { IconLogout, IconMenu, IconX } from "./Icons";

const REPO_URL = "https://github.com/emmllanitos/banpapaya-app";

// Al cambiar de página vuelve arriba; con #seccion baja hasta esa sección
function useScrollOnNavigate() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
}

function Header() {
  const { user, faceVerified, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const signedIn = user && faceVerified;

  const handleLogout = async () => {
    close();
    await logout();
    navigate("/", { replace: true });
  };

  const linkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium ${
      isActive ? "text-papaya-600" : "text-slate-600 hover:text-slate-900"
    }`;

  const links = (
    <>
      <NavLink to="/" end className={linkClass} onClick={close}>
        Inicio
      </NavLink>
      <Link to="/#productos" className={linkClass({})} onClick={close}>
        Productos
      </Link>
      <Link to="/#seguridad" className={linkClass({})} onClick={close}>
        Seguridad
      </Link>
    </>
  );

  const actions = signedIn ? (
    <>
      <NavLink to="/cuenta" className={linkClass} onClick={close}>
        Mi cuenta
      </NavLink>
      <button
        type="button"
        onClick={handleLogout}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
      >
        <IconLogout className="h-4 w-4" /> Salir
      </button>
    </>
  ) : (
    <>
      <Link
        to="/login"
        onClick={close}
        className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
      >
        Ingresar
      </Link>
      <Link
        to="/register"
        onClick={close}
        className="rounded-xl bg-papaya-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-papaya-500/30 hover:bg-papaya-600"
      >
        Abrir cuenta
      </Link>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" onClick={close} aria-label="Banco Papaya, inicio">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
          {links}
        </nav>
        <div className="hidden items-center gap-2 md:flex">{actions}</div>

        <button
          type="button"
          className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="menu-movil"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
        >
          {open ? <IconX className="h-6 w-6" /> : <IconMenu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div id="menu-movil" className="border-t border-slate-200 bg-white px-4 pb-4 md:hidden">
          <nav className="flex flex-col py-2" aria-label="Principal">
            {links}
          </nav>
          <div className="flex flex-col gap-2 [&>*]:text-center">{actions}</div>
        </div>
      )}
    </header>
  );
}

function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-slate-900 text-slate-400">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[2fr_1fr_1.5fr]">
        <div>
          <Logo light />
          <p className="mt-3 max-w-sm text-sm">
            Donde tus finanzas crecen tan saludables como una papaya.
          </p>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold text-white">Enlaces</h2>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/" className="hover:text-white">Inicio</Link>
            </li>
            <li>
              <Link to="/#productos" className="hover:text-white">Productos</Link>
            </li>
            <li>
              <Link to="/#seguridad" className="hover:text-white">Seguridad</Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-white">Ingresar</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold text-white">Proyecto académico</h2>
          <p className="text-sm">
            Banco Papaya es un banco ficticio, creado como proyecto universitario en la FET Neiva
            para demostrar el ingreso con reconocimiento facial.
          </p>
          <p className="mt-3 text-sm">
            Por Edwar Mayorga ·{" "}
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="text-papaya-400 hover:text-papaya-300">
              Ver el código en GitHub
            </a>
          </p>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs">
        © {year} Banco Papaya · Proyecto académico, no es una entidad financiera real.
      </div>
    </footer>
  );
}

export function Layout() {
  useScrollOnNavigate();
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
