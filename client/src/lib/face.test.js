import { describe, expect, it } from "vitest";
import { dataUrlToFile, faceErrorMessage, faceResult, FaceServiceError } from "./face";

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
    expect(faceResult({ status: "error", detail: "no_face" }).kind).toBe("warning");
    expect(faceResult({ status: "error", detail: "not_registered" }).kind).toBe("unregistered");
    expect(faceResult({ status: "error" }).kind).toBe("error");
  });

  it("explica los fallos del servicio", () => {
    expect(faceErrorMessage(new FaceServiceError("network"))).toMatch(/API/);
    expect(faceErrorMessage(new FaceServiceError("unauthorized"))).toMatch(/sesión/);
    expect(faceErrorMessage(new FaceServiceError("locked"))).toMatch(/15 minutos/);
    expect(faceErrorMessage(new FaceServiceError("server"))).toMatch(/problema/);
    expect(faceErrorMessage(new FaceServiceError("server", "too_few_faces"))).toMatch(/pocas fotos/);
  });
});
