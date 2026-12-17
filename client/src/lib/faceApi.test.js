import { afterEach, describe, expect, it, vi } from "vitest";
import { getFaceStatus, registerFace, verifyFace } from "./faceApi";

function mockFetch(status, body) {
  const fetch = vi.fn().mockResolvedValue({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("faceApi", () => {
  it("envía el token y usa los endpoints de /api/face", async () => {
    const fetch = mockFetch(200, { registered: true });
    expect(await getFaceStatus("tok")).toEqual({ registered: true });
    const [url, options] = fetch.mock.calls[0];
    expect(url).toMatch(/\/api\/face\/status$/);
    expect(options).toMatchObject({ method: "GET", headers: { Authorization: "Bearer tok" } });

    await verifyFace(new FormData(), "tok");
    expect(fetch.mock.calls[1][0]).toMatch(/\/api\/face\/verify$/);
    expect(fetch.mock.calls[1][1].method).toBe("POST");

    await registerFace(new FormData(), "tok");
    expect(fetch.mock.calls[2][0]).toMatch(/\/api\/face\/register$/);
  });

  it("clasifica los errores", async () => {
    mockFetch(429, { detail: "too_many_attempts" });
    await expect(verifyFace(new FormData(), "tok")).rejects.toMatchObject({ kind: "locked" });
    mockFetch(401, {});
    await expect(getFaceStatus("tok")).rejects.toMatchObject({ kind: "unauthorized" });
    mockFetch(422, { detail: "too_few_faces" });
    await expect(registerFace(new FormData(), "tok")).rejects.toMatchObject({
      kind: "server",
      message: "too_few_faces",
    });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(getFaceStatus("tok")).rejects.toMatchObject({ kind: "network" });
  });
});
