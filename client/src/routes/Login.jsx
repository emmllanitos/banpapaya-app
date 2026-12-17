import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../context/useAuth";
import { getFaceStatus, verifyFace } from "../lib/faceApi";
import { AuthLayout, AsideSteps } from "../components/AuthLayout";
import { FaceCamera } from "../components/FaceCamera";
import { IconCamera, IconRefresh, IconScanFace } from "../components/Icons";
import {
  Alert,
  Button,
  Divider,
  Field,
  GoogleButton,
  PasswordField,
  Spinner,
  Stepper,
} from "../components/ui";
import { authErrorMessage, isCancellation } from "../lib/authErrors";
import {
  dataUrlToFile,
  faceErrorMessage,
  faceResult,
  MAX_FACE_ATTEMPTS,
} from "../lib/face";
import { firstName } from "../lib/format";

const ASIDE = (
  <AsideSteps
    heading="Tu contraseña y tu rostro, juntos protegen tu dinero."
    steps={[
      ["Confirma quién eres", "Con tu correo y contraseña, o con tu cuenta de Google."],
      ["Muestra tu rostro", "Tomamos una foto y la comparamos con las de tu registro."],
      ["Listo, estás dentro", "Si tu rostro coincide, se abre tu cuenta."],
    ]}
  />
);

// Paso 1: correo y contraseña (o Google)
function CredentialsStep({ notice }) {
  const { login, loginWithGoogle, resetPassword } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(null); // "email" | "google" | null
  // notice: aviso que deja el paso del rostro al cerrar la sesión
  const [message, setMessage] = useState(notice); // { type, text }

  const handleChange = ({ target: { name, value } }) => setForm({ ...form, [name]: value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    setLoading("email");
    try {
      // Al iniciar sesión, el contexto cambia y aparece el paso del rostro
      await login(form.email, form.password);
    } catch (err) {
      setMessage({ type: "error", text: authErrorMessage(err) });
      setLoading(null);
    }
  };

  const handleGoogle = async () => {
    setMessage(null);
    setLoading("google");
    try {
      await loginWithGoogle();
    } catch (err) {
      if (!isCancellation(err)) setMessage({ type: "error", text: authErrorMessage(err) });
      setLoading(null);
    }
  };

  const handleForgotPassword = async () => {
    if (!form.email) {
      setMessage({ type: "error", text: "Escribe tu correo arriba para enviarte el enlace de recuperación." });
      return;
    }
    try {
      await resetPassword(form.email);
      setMessage({
        type: "success",
        text: `Si ${form.email} está registrado, te llegará un correo para restablecer la contraseña.`,
      });
    } catch (err) {
      setMessage({ type: "error", text: authErrorMessage(err) });
    }
  };

  return (
    <>
      {message && <Alert message={message.text} type={message.type} />}
      <form onSubmit={handleSubmit} noValidate>
        <Field
          id="email"
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          placeholder="tucorreo@ejemplo.com"
          value={form.email}
          onChange={handleChange}
          required
        />
        <PasswordField
          id="password"
          label="Contraseña"
          autoComplete="current-password"
          placeholder="Tu contraseña"
          value={form.password}
          onChange={handleChange}
          required
          extra={
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-xs font-medium text-papaya-600 hover:text-papaya-800"
            >
              ¿Olvidaste tu contraseña?
            </button>
          }
        />
        <Button type="submit" className="w-full" loading={loading === "email"} loadingText="Verificando…">
          Continuar
        </Button>
      </form>

      <Divider />
      <GoogleButton loading={loading === "google"} onClick={handleGoogle} />

      <p className="mt-6 text-center text-sm text-slate-600">
        ¿Aún no tienes cuenta?{" "}
        <Link to="/register" className="font-semibold text-papaya-600 hover:text-papaya-800">
          Ábrela aquí
        </Link>
      </p>
    </>
  );
}

// Paso 2: foto del rostro y comparación con las huellas del registro
function FaceStep({ onSignedOut }) {
  const { user, logout, markFaceVerified } = useAuth();
  const navigate = useNavigate();
  const webcamRef = useRef(null);

  const [cameraOn, setCameraOn] = useState(true);
  const [cameraReady, setCameraReady] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [message, setMessage] = useState(null);
  // null mientras se consulta; false si la cuenta aún no tiene rostro (p. ej. Google con otro correo)
  const [registered, setRegistered] = useState(null);

  useEffect(() => {
    let active = true;
    user
      .getIdToken()
      .then(getFaceStatus)
      .then((status) => active && setRegistered(status.registered))
      // Si la consulta falla se sigue con la cámara: el error se verá al verificar
      .catch(() => active && setRegistered(true));
    return () => {
      active = false;
    };
  }, [user]);

  const takePhoto = () => {
    const shot = webcamRef.current?.getScreenshot();
    if (!shot) return;
    setPhoto(shot);
    setCameraOn(false);
    setMessage(null);
  };

  const retake = () => {
    setPhoto(null);
    setCameraReady(false);
    setCameraOn(true);
  };

  const changeAccount = async () => {
    await logout();
  };

  const verify = async () => {
    setVerifying(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", dataUrlToFile(photo, "login.jpeg"));
      const token = await user.getIdToken();
      const result = faceResult(await verifyFace(formData, token));

      if (result.ok) {
        markFaceVerified();
        navigate("/cuenta", { replace: true });
        return;
      }
      if (result.kind === "unregistered") {
        setRegistered(false);
        return;
      }

      // Una foto sin rostro no cuenta como intento fallido
      const used = result.kind === "error" ? attempts + 1 : attempts;
      if (used >= MAX_FACE_ATTEMPTS) {
        onSignedOut({
          type: "error",
          text: "Tu rostro no coincidió después de varios intentos. Por seguridad cerramos la sesión.",
        });
        await logout();
        return;
      }
      setAttempts(used);
      const left = MAX_FACE_ATTEMPTS - used;
      setMessage({
        type: result.kind,
        text:
          result.kind === "error"
            ? `${result.message} Te ${left === 1 ? "queda 1 intento" : `quedan ${left} intentos`}.`
            : result.message,
      });
      retake();
    } catch (err) {
      setMessage({ type: "error", text: faceErrorMessage(err) });
      // Sesión vencida o cuenta bloqueada por intentos: se cierra la sesión
      if (err.kind === "unauthorized" || err.kind === "locked") {
        onSignedOut({ type: "error", text: faceErrorMessage(err) });
        await logout();
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm">
        <span className="truncate">
          Hola, <strong>{firstName(user)}</strong>. Ahora verifica que eres tú.
        </span>
        <button
          type="button"
          onClick={changeAccount}
          className="shrink-0 font-medium text-papaya-600 hover:text-papaya-800"
        >
          No soy yo
        </button>
      </div>

      {registered === null && (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500" role="status">
          <Spinner /> Revisando tu cuenta…
        </div>
      )}

      {registered === false && (
        <div className="rounded-2xl border border-papaya-200 bg-papaya-50 p-5 text-sm text-slate-700">
          <p className="font-semibold text-slate-900">Esta cuenta todavía no tiene rostro registrado</p>
          <p className="mt-2">
            Entraste como <strong className="break-all">{user.email}</strong>, pero aún no hay fotos de tu
            rostro asociadas a ese correo. Pasa cuando entras con Google usando un correo distinto al
            de tu registro.
          </p>
          <p className="mt-2">Regístralo ahora con esta misma cuenta; toma unos 10 segundos.</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button onClick={() => navigate("/register")} className="flex-1">
              <IconScanFace className="h-4 w-4" /> Registrar mi rostro
            </Button>
            <Button variant="secondary" onClick={changeAccount} className="flex-1">
              Usar otra cuenta
            </Button>
          </div>
        </div>
      )}

      {registered && (
        <>
          {message && <Alert message={message.text} type={message.type} />}

          <FaceCamera
            webcamRef={webcamRef}
            photo={photo}
            active={cameraOn}
            onReady={setCameraReady}
            overlay={
              verifying && (
                <div className="absolute inset-0 grid place-items-center bg-slate-900/60 text-white">
                  <div className="flex flex-col items-center gap-3">
                    <IconScanFace className="h-12 w-12 animate-pulse" />
                    <span className="text-sm font-medium">Comparando tu rostro…</span>
                  </div>
                </div>
              )
            }
          />
          <p className="mt-3 text-center text-xs text-slate-500">
            Ubica tu cara dentro del óvalo, de frente y con buena luz.
          </p>

          <div className="mt-5 flex gap-3">
            {photo ? (
              <>
                <Button variant="secondary" onClick={retake} disabled={verifying} className="flex-1">
                  <IconRefresh className="h-4 w-4" /> Repetir
                </Button>
                <Button onClick={verify} loading={verifying} loadingText="Verificando…" className="flex-1">
                  Verificar rostro
                </Button>
              </>
            ) : (
              <Button onClick={takePhoto} disabled={!cameraReady} className="w-full">
                <IconCamera className="h-4 w-4" /> Tomar foto
              </Button>
            )}
          </div>
        </>
      )}
    </>
  );
}

export const Login = () => {
  const { user } = useAuth();
  const [notice, setNotice] = useState(null);
  // Con sesión iniciada pero sin rostro verificado, toca el paso 2
  const step = user ? 1 : 0;

  return (
    <AuthLayout
      title={step === 0 ? "Ingresa a tu cuenta" : "Verifica tu rostro"}
      subtitle={step === 0 ? "Bienvenido de nuevo a Banco Papaya" : "Último paso para entrar"}
      aside={ASIDE}
    >
      <Stepper steps={["Tus datos", "Tu rostro"]} current={step} />
      {step === 0 ? <CredentialsStep notice={notice} /> : <FaceStep onSignedOut={setNotice} />}
    </AuthLayout>
  );
};
