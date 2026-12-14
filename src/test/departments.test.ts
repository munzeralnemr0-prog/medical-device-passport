import { describe, expect, it } from "vitest";
import { departmentNames, departmentNameError } from "@/lib/departments";

describe("department management", () => {
  it("offers a new department even when no devices belong to it", () => {
    expect(departmentNames([{ name: "Yeni bölüm" }], [{ department: "Acil" }])).toEqual(["Acil", "Yeni bölüm"]);
  });
  it("rejects blank department names", () => {
    expect(departmentNameError("  ", [])).toBe("empty");
  });
  it("rejects duplicate department names using Turkish casing", () => {
    expect(departmentNameError(" ACİL ", ["Acil"])).toBe("duplicate");
    expect(departmentNameError("Yeni", ["Acil"], "Acil")).toBeNull();
  });
});