import { describe, expect, it } from "vitest";
import {
  authErrorMessage,
  isCancellation,
  MIN_PASSWORD_LENGTH,
  validateRegistration,
} from "./authErrors";

describe("authErrors", () => {
  it("traduce los errores de Firebase", () => {
    expect(authErrorMessage({ code: "auth/invalid-credential" })).toBe(
      "Correo o contraseña incorrectos."
    );
    expect(authErrorMessage({ code: "otro" })).toBe("Ocurrió un error. Inténtalo de nuevo.");
  });

  it("reconoce cuando el usuario cierra la ventana de Google", () => {
    expect(isCancellation({ code: "auth/popup-closed-by-user" })).toBe(true);
    expect(isCancellation({ code: "auth/invalid-email" })).toBe(false);
  });

  it("valida el registro", () => {
    const ok = { name: "Ana", email: "ana@test.com", password: "secreto", confirmation: "secreto" };
    expect(validateRegistration(ok)).toBe("");
    expect(validateRegistration({ ...ok, name: "  " })).toBe("Escribe tu nombre.");
    expect(validateRegistration({ ...ok, password: "a".repeat(MIN_PASSWORD_LENGTH - 1) })).toMatch(
      /al menos/
    );
    expect(validateRegistration({ ...ok, confirmation: "otra" })).toBe(
      "Las contraseñas no coinciden."
    );
  });
});
