import { describe, expect, it } from "vitest";

import { autoMap, buildImport, parseDate, type Cell } from "@/lib/device-import";
import { deviceUrl } from "@/lib/devices";

const row = (...values: unknown[]): Cell[] => values.map((v) => ({ v }));

describe("device QR address", () => {
  it("gives every device its own address", () => {
    const a = deviceUrl("https://example.com/", "11111111-1111-1111-1111-111111111111");
    const b = deviceUrl("https://example.com", "22222222-2222-2222-2222-222222222222");
    expect(a).toBe("https://example.com/d/11111111-1111-1111-1111-111111111111");
    expect(b).not.toBe(a);
  });
});

describe("spreadsheet import", () => {
  it("recognises Arabic and Turkish column headings", () => {
    expect(autoMap(["اسم الجهاز", "الرقم التسلسلي", "القسم"])).toEqual({
      name: 0,
      serial_number: 1,
      department: 2,
    });
    expect(autoMap(["Seri No", "Cihaz Adı", "Marka", "Model", "Bölüm"])).toEqual({
      serial_number: 0,
      name: 1,
      manufacturer: 2,
      model: 3,
      department: 4,
    });
  });

  it("skips repeated and already-registered devices and rows without a name", () => {
    const grid = [
      row("Cihaz Adı", "Seri No", "Kat"),
      row("Monitor", "A1", "2"),
      row("Monitor", "A1", "2"),
      row("", "A2", "1"),
      row("Pump", "B7", "3"),
      row("", "", ""),
    ];
    const result = buildImport(grid, 0, autoMap(grid[0]!.map((c) => String(c.v))), new Set(["s:b7"]));
    expect(result.total).toBe(4);
    expect(result.valid.map((v) => v.device.serial_number)).toEqual(["A1"]);
    expect(result.skipped).toEqual([
      { row: 3, reason: "duplicateInFile" },
      { row: 4, reason: "noName" },
      { row: 5, reason: "alreadyExists" },
    ]);
  });

  it("keeps unmapped columns as extra information", () => {
    const grid = [row("Device Name", "Voltaj"), row("Ventilator", "220V")];
    const result = buildImport(grid, 0, { name: 0 }, new Set());
    expect(result.valid[0]?.device.extra).toEqual({ Voltaj: "220V" });
  });

  it("reads Excel serial dates and day-first text dates", () => {
    expect(parseDate({ v: 45292 })).toBe("2024-01-01");
    expect(parseDate({ v: "15.03.2022" })).toBe("2022-03-15");
    expect(parseDate({ v: "soon" })).toBeNull();
  });
});
