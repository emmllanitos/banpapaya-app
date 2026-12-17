import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { getAdditionalUserInfo } from "firebase/auth";
import { useAuth } from "../context/useAuth";
import { uploadRegisterImages } from "../openCV/openCV";
import { AuthLayout, AsideSteps } from "../components/AuthLayout";
import { FaceCamera } from "../components/FaceCamera";
import { IconCamera, IconCheck, IconCpu, IconRefresh } from "../components/Icons";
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
import {
  authErrorMessage,
  isCancellation,
  MIN_PASSWORD_LENGTH,
  validateRegistration,
} from "../lib/authErrors";
import {
  dataUrlToFile,
  faceErrorMessage,
  FaceServiceError,
  REGISTER_INTERVAL_MS,
  REGISTER_PHOTOS,
} from "../lib/face";

const ASIDE = (
  <AsideSteps
    heading="Abre tu cuenta y registra tu rostro en un par de minutos."
    steps={[
      ["Crea tu usuario", "Con tu nombre, correo y contraseña, o con Google."],
      ["Registra tu rostro", "Tomamos 100 fotos de tu cara en unos 10 segundos."],
      ["Entrenamos el modelo", "Aprende a reconocerte para tus próximos ingresos."],
    ]}
  />
);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const Register = () => {
  const { user, faceVerified, signup, loginWithGoogle, markFaceVerified } = useAuth();
  const navigate = useNavigate();

  // Sesión iniciada sin rostro registrado (p. ej. Google con otro correo): solo falta el rostro
  const [sessionUser] = useState(() => (user && !faceVerified ? user : null));
  const [step, setStep] = useState(sessionUser ? 1 : 0);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmation: "" });
  const [googleCredential, setGoogleCredential] = useState(null);
  const [loading, setLoading] = useState(null); // "google" | null
  const [message, setMessage] = useState(null);

  // Paso 2: cámara y fotos
  const webcamRef = useRef(null);
  const mounted = useRef(true);
  const [cameraReady, setCameraReady] = useState(false);
  const [phase, setPhase] = useState("idle"); // idle | capturing | ready | saving
  const [progress, setProgress] = useState(0);
  const [photos, setPhotos] = useState([]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handleChange = ({ target: { name, value } }) => setForm({ ...form, [name]: value });

  const goToFace = (e) => {
    e.preventDefault();
    const problem = validateRegistration(form);
    if (problem) {
      setMessage({ type: "error", text: problem });
      return;
    }
    setMessage(null);
    setStep(1);
  };

  const handleGoogle = async () => {
    setMessage(null);
    setLoading("google");
    try {
      const credential = await loginWithGoogle();
      setGoogleCredential(credential);
      setStep(1);
    } catch (err) {
      if (!isCancellation(err)) setMessage({ type: "error", text: authErrorMessage(err) });
    } finally {
      setLoading(null);
    }
  };

  // Toma REGISTER_PHOTOS capturas, una cada REGISTER_INTERVAL_MS
  const capture = async () => {
    setMessage(null);
    setPhase("capturing");
    setProgress(0);
    const shots = [];
    for (let i = 0; i < REGISTER_PHOTOS; i++) {
      await wait(REGISTER_INTERVAL_MS);
      if (!mounted.current) return;
      const shot = webcamRef.current?.getScreenshot();
      if (shot) shots.push(shot);
      setProgress(i + 1);
    }
    setPhotos(shots);
    setPhase("ready");
  };

  const retake = () => {
    setPhotos([]);
    setCameraReady(false);
    setPhase("idle");
  };

  const finish = async () => {
    setMessage(null);
    setPhase("saving");
    let credential = googleCredential;
    let createdNow = false;
    try {
      if (!credential && sessionUser) {
        // La cuenta ya existe: solo se suben las fotos
        credential = { user: sessionUser };
      } else if (credential) {
        // Solo se borra en caso de error si la cuenta de Google es nueva
        createdNow = Boolean(getAdditionalUserInfo(credential)?.isNewUser);
      } else {
        credential = await signup(form.email, form.password, form.name);
        createdNow = true;
      }

      const formData = new FormData();
      photos.forEach((photo, index) => formData.append("files", dataUrlToFile(photo, `imagen_${index}.jpeg`)));
      const token = await credential.user.getIdToken();
      const data = await uploadRegisterImages(formData, token);
      if (data.status !== "success") throw new FaceServiceError("server");

      markFaceVerified();
      navigate("/cuenta", { replace: true, state: { welcome: true } });
    } catch (err) {
      // Si las fotos no se guardan, no se deja la cuenta a medias
      if (createdNow && credential) await credential.user.delete().catch(() => {});

      if (err instanceof FaceServiceError) {
        setMessage({ type: "error", text: faceErrorMessage(err) });
        setPhase("ready");
      } else {
        // Error de Firebase (p. ej. correo ya registrado): se corrige en el paso 1,
        // las fotos quedan guardadas para no repetirlas
        setMessage({ type: "error", text: authErrorMessage(err) });
        setPhase("ready");
        setStep(0);
      }
    }
  };

  const saving = phase === "saving";

  return (
    <AuthLayout
      title={step === 0 ? "Abre tu cuenta" : "Registra tu rostro"}
      subtitle={
        step === 0
          ? "Es gratis y solo toma un par de minutos"
          : "Con estas fotos te reconoceremos cada vez que ingreses"
      }
      aside={ASIDE}
    >
      <Stepper steps={["Tus datos", "Tu rostro"]} current={step} />
      {message && <Alert message={message.text} type={message.type} />}

      {step === 0 ? (
        <>
          <form onSubmit={goToFace} noValidate>
            <Field
              id="name"
              label="Nombre"
              autoComplete="name"
              placeholder="Tu nombre"
              maxLength={60}
              value={form.name}
              onChange={handleChange}
              required
            />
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
              autoComplete="new-password"
              placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
              value={form.password}
              onChange={handleChange}
              required
            />
            <PasswordField
              id="confirmation"
              label="Confirmar contraseña"
              autoComplete="new-password"
              placeholder="Repite la contraseña"
              value={form.confirmation}
              onChange={handleChange}
              required
            />
            <Button type="submit" className="w-full">
              {photos.length ? "Continuar con mis fotos" : "Continuar"}
            </Button>
          </form>

          <Divider />
          <GoogleButton loading={loading === "google"} onClick={handleGoogle}>
            Registrarse con Google
          </GoogleButton>

          <p className="mt-6 text-center text-sm text-slate-600">
            ¿Ya tienes cuenta?{" "}
            <Link to="/login" className="font-semibold text-papaya-600 hover:text-papaya-800">
              Ingresa aquí
            </Link>
          </p>
        </>
      ) : (
        <>
          {sessionUser && !googleCredential && (
            <p className="mb-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Vas a registrar el rostro de <strong className="break-all">{sessionUser.email}</strong>.
            </p>
          )}
          <FaceCamera
            webcamRef={webcamRef}
            photo={photos.at(-1)}
            active={phase === "idle" || phase === "capturing"}
            onReady={setCameraReady}
            overlay={
              <>
                {phase === "capturing" && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/80 to-transparent p-4 text-white">
                    <p className="mb-2 text-sm font-medium">
                      Mueve un poco la cabeza a los lados… {progress}/{REGISTER_PHOTOS}
                    </p>
                    <div className="h-2 overflow-hidden rounded-full bg-white/25">
                      <div
                        className="h-full rounded-full bg-papaya-400 transition-[width]"
                        style={{ width: `${(progress / REGISTER_PHOTOS) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
                {phase === "ready" && (
                  <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-hoja-500 px-3 py-1 text-xs font-semibold text-white">
                    <IconCheck className="h-4 w-4" /> {photos.length} fotos listas
                  </div>
                )}
                {saving && (
                  <div className="absolute inset-0 grid place-items-center bg-slate-900/70 p-6 text-center text-white">
                    <div className="flex flex-col items-center gap-3">
                      <IconCpu className="h-12 w-12 animate-pulse" />
                      <p className="font-semibold">Creando tu cuenta y entrenando el modelo…</p>
                      <p className="text-sm text-white/80">Puede tardar unos segundos. No cierres esta página.</p>
                    </div>
                  </div>
                )}
              </>
            }
          />

          {phase === "idle" && (
            <ul className="mt-4 space-y-1 text-sm text-slate-600">
              <li>• Ubica tu cara dentro del óvalo, con buena luz.</li>
              <li>• Durante la captura, mueve un poco la cabeza y cambia la expresión.</li>
              {googleCredential && (
                <li>• Te registrarás como <strong>{googleCredential.user.email}</strong>.</li>
              )}
            </ul>
          )}

          <div className="mt-5 flex gap-3">
            {phase === "idle" && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => setStep(0)}
                  disabled={Boolean(googleCredential || sessionUser)}
                >
                  Atrás
                </Button>
                <Button onClick={capture} disabled={!cameraReady} className="flex-1">
                  <IconCamera className="h-4 w-4" /> Iniciar captura
                </Button>
              </>
            )}
            {phase === "capturing" && (
              <Button disabled className="w-full">
                <Spinner /> Capturando fotos…
              </Button>
            )}
            {(phase === "ready" || saving) && (
              <>
                <Button variant="secondary" onClick={retake} disabled={saving}>
                  <IconRefresh className="h-4 w-4" /> Repetir
                </Button>
                <Button onClick={finish} loading={saving} loadingText="Creando cuenta…" className="flex-1">
                  Crear mi cuenta
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </AuthLayout>
  );
};
