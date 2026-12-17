import { FaceServiceError } from "./face";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

const ERROR_KINDS = { 401: "unauthorized", 429: "locked" };

const requestWithToken = async (path, token, formData) => {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: formData ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
  } catch {
    // La API no responde (apagada o sin red)
    throw new FaceServiceError("network");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new FaceServiceError(ERROR_KINDS[response.status] ?? "server", data.detail);
  }
  return data;
};

// Indica si el usuario autenticado ya registró su rostro: { registered }
export const getFaceStatus = (token) => requestWithToken("/api/face/status", token);

// Sube las fotos de registro del usuario autenticado
export const registerFace = (formData, token) =>
  requestWithToken("/api/face/register", token, formData);

// Compara la foto con el rostro registrado del usuario autenticado
export const verifyFace = (formData, token) =>
  requestWithToken("/api/face/verify", token, formData);
