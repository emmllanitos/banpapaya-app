// Saludo según la hora del día
export function greetingFor(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Buenos días";
  if (hour >= 12 && hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

// Primer nombre para el saludo; si no hay nombre, la parte del correo antes de la @
export function firstName(user) {
  const name = user?.displayName?.trim();
  if (name) return name.split(/\s+/)[0];
  return user?.email?.split("@")[0] ?? "";
}

const pesos = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function formatCOP(value) {
  return pesos.format(value);
}

export function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
}
