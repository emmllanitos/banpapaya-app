import { describe, expect, it } from "vitest";
import {
  authErrorMessage,
  isCancellation,
  MIN_PASSWORD_LENGTH,
  validateRegistration,
} from "./authErrors";
import { dataUrlToFile, faceErrorMessage, faceResult, FaceServiceError } from "./face";
import { firstName, formatCOP, greetingFor } from "./format";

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

describe("face", () => {
  it("convierte una captura en archivo JPEG", async () => {
    const dataUrl = `data:image/jpeg;base64,${btoa("\xff\xd8\xff")}`;
    const file = dataUrlToFile(dataUrl, "login.jpeg");
    expect(file.name).toBe("login.jpeg");
    expect(file.type).toBe("image/jpeg");
    expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([0xff, 0xd8, 0xff]);
  });

  it("interpreta la respuesta de la API", () => {
    expect(faceResult({ status: "success" })).toEqual({ ok: true });
    expect(faceResult({ status: "error", detail: "sin_rostro" }).kind).toBe("warning");
    expect(faceResult({ status: "error" }).kind).toBe("error");
    expect(faceResult({ status: "error", detail: "sin_registro" }).kind).toBe("unregistered");
  });

  it("explica los fallos del servicio", () => {
    expect(faceErrorMessage(new FaceServiceError("network"))).toMatch(/API/);
    expect(faceErrorMessage(new FaceServiceError("unauthorized"))).toMatch(/sesión/);
    expect(faceErrorMessage(new FaceServiceError("server"))).toMatch(/problema/);
    expect(faceErrorMessage(new FaceServiceError("server", "pocos_rostros"))).toMatch(/pocas fotos/);
  });
});

describe("format", () => {
  it("saluda según la hora", () => {
    expect(greetingFor(new Date(2026, 0, 1, 8))).toBe("Buenos días");
    expect(greetingFor(new Date(2026, 0, 1, 15))).toBe("Buenas tardes");
    expect(greetingFor(new Date(2026, 0, 1, 22))).toBe("Buenas noches");
    expect(greetingFor(new Date(2026, 0, 1, 3))).toBe("Buenas noches");
  });

  it("usa el primer nombre o el correo", () => {
    expect(firstName({ displayName: "Edwar Mayorga", email: "e@x.com" })).toBe("Edwar");
    expect(firstName({ displayName: null, email: "emmllanitos@x.com" })).toBe("emmllanitos");
  });

  it("formatea pesos colombianos", () => {
    expect(formatCOP(2450000).replace(/\s/g, " ")).toMatch(/2\.450\.000/);
  });
});
