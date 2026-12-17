import { FaceServiceError } from "../lib/face";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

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
    throw new FaceServiceError(response.status === 401 ? "unauthorized" : "server", data.detail);
  }
  return data;
};

// Verifica el rostro del usuario autenticado en Firebase
export const resultOpenCV = (formData, token) =>
  requestWithToken("/api/filelogin/", token, formData);

// Indica si el usuario autenticado ya registró su rostro: { registered }
export const faceStatus = (token) => requestWithToken("/api/rostro/", token);

// Sube las fotos de registro del usuario autenticado en Firebase
export const uploadRegisterImages = (formData, token) =>
  requestWithToken("/api/archivo/", token, formData);
