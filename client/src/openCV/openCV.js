const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

const postWithToken = async (path, formData, token) => {
  const result = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  return result.json();
};

// Verifica el rostro del usuario autenticado en Firebase
export const resultOpenCV = (formData, token) =>
  postWithToken("/api/filelogin/", formData, token);

// Sube las fotos de registro del usuario autenticado en Firebase
export const uploadRegisterImages = (formData, token) =>
  postWithToken("/api/archivo/", formData, token);
