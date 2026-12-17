// Utilidades para hablar con la API de reconocimiento facial

// Número de fotos que se toman al registrarse y pausa entre cada una
export const REGISTER_PHOTOS = 100;
export const REGISTER_INTERVAL_MS = 100;

// Intentos de verificación antes de cerrar la sesión por seguridad
export const MAX_FACE_ATTEMPTS = 3;

export class FaceServiceError extends Error {
  constructor(kind, detail) {
    super(detail || kind);
    this.kind = kind; // "network" | "unauthorized" | "locked" | "server"
  }
}

// Convierte una captura de la cámara (data URL) en un archivo para enviar
export function dataUrlToFile(dataUrl, name) {
  const [header, base64] = dataUrl.split(",");
  const type = header.match(/:(.*?);/)[1];
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new File([bytes], name, { type });
}

// Resultado de /api/face/verify: { status: "success" } o { status: "error", detail? }
export function faceResult(result) {
  if (result?.status === "success") return { ok: true };
  if (result?.detail === "not_registered") {
    return {
      ok: false,
      kind: "unregistered",
      message: "Esta cuenta todavía no tiene un rostro registrado.",
    };
  }
  if (result?.detail === "no_face") {
    return {
      ok: false,
      kind: "warning",
      message: "No detectamos un rostro en la foto. Acércate a la cámara, con buena luz, y vuelve a intentarlo.",
    };
  }
  return {
    ok: false,
    kind: "error",
    message: "Tu rostro no coincide con esta cuenta. Mira de frente a la cámara y vuelve a intentarlo.",
  };
}

export function faceErrorMessage(error) {
  if (error?.message === "too_few_faces") {
    return "Detectamos tu rostro en muy pocas fotos. Busca buena luz, ubica tu cara dentro del óvalo y repite la captura.";
  }
  if (error?.kind === "network") {
    return "No pudimos conectar con el servicio de reconocimiento facial. Verifica que la API esté encendida.";
  }
  if (error?.kind === "locked") {
    return "Demasiados intentos fallidos con tu rostro. Por seguridad, espera 15 minutos antes de volver a intentarlo.";
  }
  if (error?.kind === "unauthorized") {
    return "Tu sesión expiró. Vuelve a iniciar sesión.";
  }
  return "El servicio de reconocimiento facial tuvo un problema. Inténtalo de nuevo en unos segundos.";
}
