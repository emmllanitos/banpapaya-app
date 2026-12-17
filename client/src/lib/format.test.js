import { describe, expect, it } from "vitest";
import { firstName, formatCOP, greetingFor } from "./format";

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
