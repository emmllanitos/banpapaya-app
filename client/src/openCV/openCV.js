import { FaceServiceError } from "../lib/face";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

const postWithToken = async (path, formData, token) => {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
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
  postWithToken("/api/filelogin/", formData, token);

// Sube las fotos de registro del usuario autenticado en Firebase
export const uploadRegisterImages = (formData, token) =>
  postWithToken("/api/archivo/", formData, token);
