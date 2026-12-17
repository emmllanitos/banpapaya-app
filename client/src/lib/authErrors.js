export const MIN_PASSWORD_LENGTH = 6;

// Mensajes en español para los errores de Firebase Authentication
const MESSAGES = {
  "auth/invalid-email": "El correo electrónico no es válido.",
  "auth/missing-email": "Escribe tu correo electrónico.",
  "auth/missing-password": "Escribe tu contraseña.",
  // Firebase ya no distingue "usuario no existe" de "contraseña incorrecta"
  "auth/invalid-credential": "Correo o contraseña incorrectos.",
  "auth/wrong-password": "Correo o contraseña incorrectos.",
  "auth/user-not-found": "Correo o contraseña incorrectos.",
  "auth/user-disabled": "Esta cuenta está deshabilitada.",
  "auth/too-many-requests": "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  "auth/weak-password": `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
  "auth/email-already-in-use": "Ese correo ya está registrado. Inicia sesión.",
  "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Permite las ventanas emergentes.",
  "auth/unauthorized-domain": "Este dominio no está autorizado para iniciar sesión con Google.",
  "auth/account-exists-with-different-credential":
    "Ese correo ya está registrado con otro método de inicio de sesión.",
  "auth/network-request-failed": "Sin conexión. Revisa tu internet e inténtalo de nuevo.",
};

export function authErrorMessage(error, fallback = "Ocurrió un error. Inténtalo de nuevo.") {
  return MESSAGES[error?.code] || fallback;
}

// El usuario cerró la ventana de Google a propósito: no hace falta mostrar error
export function isCancellation(error) {
  return ["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(error?.code);
}

// Validación del formulario de registro antes de crear la cuenta
export function validateRegistration({ name, email, password, confirmation }) {
  if (!name.trim()) return "Escribe tu nombre.";
  if (!email.trim()) return "Escribe tu correo electrónico.";
  if (password.length < MIN_PASSWORD_LENGTH) return MESSAGES["auth/weak-password"];
  if (password !== confirmation) return "Las contraseñas no coinciden.";
  return "";
}
