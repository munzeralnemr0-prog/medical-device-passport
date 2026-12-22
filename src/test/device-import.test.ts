import { describe, expect, it } from "vitest";

import { autoMap, buildImport, mergeImportDevice, parseDate, type Cell } from "@/lib/device-import";
import { deviceUrl, nextDeviceCode } from "@/lib/devices";

const row = (...values: unknown[]): Cell[] => values.map((v) => ({ v }));

describe("device QR address", () => {
  it("gives every device its own address", () => {
    const a = deviceUrl("https://example.com/", "11111111-1111-1111-1111-111111111111");
    const b = deviceUrl("https://example.com", "22222222-2222-2222-2222-222222222222");
    expect(a).toBe("https://example.com/d/11111111-1111-1111-1111-111111111111");
    expect(b).not.toBe(a);
  });
  it("opens the public device page for labels created in preview", () => {
    for (const origin of ["http://localhost:8080", "https://id-preview--project.lovable.app", "https://id-preview-6--project.lovable.app", "https://preview-ab12--project.lovable.app"]) {
      expect(deviceUrl(origin, "device-id")).toBe("https://medical-device-passport.akademi-system.workers.dev/d/device-id");
    }
  });
});

describe("new device code", () => {
  it("continues after the highest existing code", () => {
    expect(nextDeviceCode(["AKD-000002", null, "AKD-000860", "AKD-000015"])).toBe("AKD-000861");
    expect(nextDeviceCode([])).toBe("");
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

  it("matches the hospital inventory file and keeps devices without a serial number", () => {
    const headers = ["Equipment_ID", "CİHAZ", "DEMİRBAŞ NUMARASI", "MODEL", "MARKA", "SERİ NO", "BULUNDUGU YER", "ETİKET NO", "QR_URL", "QR_DURUM", "VERI_KONTROL_NOTU"];
    const mapping = autoMap(headers);
    expect(mapping).toEqual({
      device_code: 0,
      name: 1,
      asset_number: 2,
      model: 3,
      manufacturer: 4,
      serial_number: 5,
      department: 6,
    });
    const grid = [
      row(...headers),
      row("AKD-000005", "FLOWMETRE", "1005", "MERKEZİ SİSTEM", "MEDİKAR", "-", "3.KAT", "M2609906", "", "Bekliyor", ""),
      row("AKD-000006", "FLOWMETRE", "1005", "MERKEZİ SİSTEM", "MEDİKAR", "-", "3.KAT", "YOK", "", "Bekliyor", ""),
    ];
    const result = buildImport(grid, 0, mapping, new Set(["c:akd000006"]));
    expect(result.valid).toHaveLength(1);
    expect(result.valid[0]?.device).toMatchObject({
      device_code: "AKD-000005",
      serial_number: null,
      status: "active",
      extra: { "ETİKET NO": "M2609906" },
    });
    expect(result.updates).toHaveLength(1);
    expect(result.updates[0]?.device.device_code).toBe("AKD-000006");
    expect(result.skipped).toEqual([]);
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

describe("calibration dates on the device form", () => {
  const latest = { performed_at: "2026-03-12", next_due: "2027-03-12" };

  it("adds a calibration record when the date is new", async () => {
    const { calibrationChange } = await import("@/lib/devices");
    expect(calibrationChange(null, { performed_at: "2026-11-25", next_due: "2027-11-25" })).toEqual({
      kind: "insert",
      performed_at: "2026-11-25",
      next_due: "2027-11-25",
    });
    expect(calibrationChange(latest, { performed_at: "2026-11-25", next_due: "" })).toEqual({
      kind: "insert",
      performed_at: "2026-11-25",
      next_due: null,
    });
  });

  it("only moves the next date when the calibration date is unchanged", async () => {
    const { calibrationChange } = await import("@/lib/devices");
    expect(calibrationChange(latest, { performed_at: "2026-03-12", next_due: "2027-06-01" })).toEqual({
      kind: "update",
      next_due: "2027-06-01",
    });
  });

  it("changes nothing when the dates are untouched or empty", async () => {
    const { calibrationChange } = await import("@/lib/devices");
    expect(calibrationChange(latest, { performed_at: "2026-03-12", next_due: "2027-03-12" })).toEqual({ kind: "none" });
    expect(calibrationChange(null, { performed_at: "", next_due: "" })).toEqual({ kind: "none" });
  });
});

describe("existing device spreadsheet updates", () => {
  it("updates by device code, skips duplicate rows and adds new codes", () => {
    const grid = [row("Equipment ID", "CİHAZ", "DEMİRBAŞ NUMARASI"), row("AKD-000001", "Monitor", "2001"), row("AKD-000001", "Monitor", "2002"), row("AKD-000002", "Pump", "2003")];
    const result = buildImport(grid, 0, autoMap(grid[0]!.map(c => String(c.v))), new Set(["c:akd000001"]));
    expect(result.updates.map(v => v.device.asset_number)).toEqual(["2001"]);
    expect(result.valid.map(v => v.device.device_code)).toEqual(["AKD-000002"]);
    expect(result.skipped).toEqual([{ row: 3, reason: "duplicateInFile" }]);
  });
  it("preserves unmapped fields, manual notes and extra information", () => {
    const grid = [row("Equipment ID", "CİHAZ", "DEMİRBAŞ NUMARASI", "VERI_KONTROL_NOTU"), row("AKD-000001", "Monitor", "2001", "Old spreadsheet warning")];
    const mapping = autoMap(grid[0]!.map(c => String(c.v)));
    const incoming = buildImport(grid, 0, mapping, new Set(["c:akd000001"])).updates[0]!.device;
    const existing = { ...incoming, asset_number: "1001", status: "maintenance" as const, department: "ICU", notes: "Manual note", extra: { Voltage: "220V" } };
    expect(mergeImportDevice(existing, incoming, mapping)).toMatchObject({ asset_number: "2001", status: "maintenance", department: "ICU", notes: "Manual note", extra: { Voltage: "220V" } });
    expect(incoming.notes).toBeNull();
    expect(incoming.extra).toEqual({});
    const cleared = mergeImportDevice(existing, { ...incoming, asset_number: null }, mapping);
    expect(cleared.asset_number).toBeNull();
  });
});
