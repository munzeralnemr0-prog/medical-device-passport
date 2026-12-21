import type { DeviceStatus } from "@/lib/devices";

export type Cell = { v: unknown; w?: string };

export const IMPORT_FIELDS = [
  "name",
  "device_code",
  "asset_number",
  "serial_number",
  "manufacturer",
  "model",
  "department",
  "location",
  "status",
  "purchase_date",
  "warranty_end",
  "supplier",
  "notes",
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
export type Mapping = Partial<Record<ImportField, number>>;

const DATE_FIELDS = new Set<ImportField>(["purchase_date", "warranty_end"]);

const norm = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/[\s_\-./:()#]+/g, "");

// Column headings seen in Arabic, Turkish and English inventories.
const SYNONYMS: Record<ImportField, string[]> = {
  device_code: ["equipment id", "equipment code", "device id", "device code", "cihaz id", "cihaz kodu", "ekipman id", "ekipman kodu", "ekipman no", "كود المعدة", "معرف الجهاز"],
  name: ["اسم الجهاز", "الجهاز", "الاسم", "اسم", "cihaz adı", "cihaz", "cihazın adı", "cihaz ismi", "device name", "device", "equipment name", "equipment", "name", "description", "tanım"],
  asset_number: ["رقم الأصل", "رقم الجهاز", "الرقم", "كود الجهاز", "demirbaş no", "demirbaş numarası", "envanter no", "künye no", "cihaz no", "asset number", "asset no", "asset id", "asset tag", "inventory no", "code"],
  serial_number: ["الرقم التسلسلي", "رقم تسلسلي", "السيريال", "seri no", "seri numarası", "serial number", "serial no", "serial", "s/n", "sn"],
  manufacturer: ["الشركة المصنعة", "الشركة الصانعة", "المصنع", "الماركة", "الصانع", "marka", "üretici", "üretici firma", "manufacturer", "brand", "make"],
  model: ["الموديل", "الطراز", "موديل", "model", "model no", "model adı"],
  department: ["القسم", "الإدارة", "الوحدة", "bölüm", "birim", "servis", "departman", "bulunduğu yer", "bulundugu yer", "bulunduğu bölüm", "department", "dept", "unit", "ward"],
  location: ["الموقع", "المكان", "الغرفة", "الطابق", "konum", "yer", "lokasyon", "oda", "kat", "location", "room", "floor"],
  status: ["الحالة", "حالة الجهاز", "durum", "durumu", "status", "condition"],
  purchase_date: ["تاريخ الشراء", "تاريخ التوريد", "تاريخ التركيب", "alım tarihi", "satın alma tarihi", "kurulum tarihi", "purchase date", "installation date", "install date"],
  warranty_end: ["نهاية الضمان", "انتهاء الضمان", "تاريخ انتهاء الضمان", "الضمان", "garanti bitiş", "garanti bitiş tarihi", "garanti", "warranty end", "warranty expiry", "warranty"],
  supplier: ["المورد", "الوكيل", "الشركة الموردة", "tedarikçi", "firma", "satıcı firma", "supplier", "vendor", "agent"],
  notes: ["ملاحظات", "ملاحظة", "açıklama", "not", "notlar", "notes", "note", "remarks", "comments"],
};

const STATUS_WORDS: Record<DeviceStatus, string[]> = {
  active: ["يعمل", "سليم", "فعال", "نشط", "جيد", "aktif", "çalışıyor", "faal", "active", "working", "ok", "good", "in service"],
  maintenance: ["تحت الصيانة", "صيانة", "bakımda", "arızalı", "tamirde", "maintenance", "under maintenance", "repair", "faulty"],
  out_of_service: ["خارج الخدمة", "معطل", "متوقف", "تالف", "hurda", "kullanım dışı", "pasif", "out of service", "retired", "scrapped", "inactive"],
};

/** Tracking columns of the spreadsheet itself (QR_URL, QR_DURUM): not device information. */
export const isIgnoredHeader = (header: string) => norm(header).startsWith("qr") || norm(header) === "verikontrolnotu";

const PLACEHOLDERS = new Set(["-", "--", "—", "–", "yok", "n/a", "na", "لا يوجد"]);

/** Cell text with "nothing here" markers such as "-" or "YOK" read as empty. */
export function cellValue(cell: Cell | undefined) {
  const text = cellText(cell);
  return PLACEHOLDERS.has(text.toLocaleLowerCase("tr")) ? "" : text;
}

export function cellText(cell: Cell | undefined) {
  if (!cell) return "";
  const raw = cell.w ?? (cell.v == null ? "" : String(cell.v));
  return raw.trim();
}

/** Guess which column holds each field; every column is used at most once. */
export function autoMap(headers: string[]): Mapping {
  const normalized = headers.map((h) => (isIgnoredHeader(h) ? "" : norm(h)));
  const mapping: Mapping = {};
  const used = new Set<number>();
  for (const exact of [true, false]) {
    for (const field of IMPORT_FIELDS) {
      if (mapping[field] !== undefined) continue;
      const words = SYNONYMS[field].map(norm);
      const index = normalized.findIndex(
        (h, i) =>
          !used.has(i) &&
          h !== "" &&
          (exact ? words.includes(h) : words.some((w) => w.length > 3 && h.includes(w))),
      );
      if (index >= 0) {
        mapping[field] = index;
        used.add(index);
      }
    }
  }
  return mapping;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Excel serial numbers, years, and d.m.y / d/m/y / y-m-d text become yyyy-mm-dd. */
export function parseDate(cell: Cell | undefined): string | null {
  if (!cell) return null;
  const v = cell.v;
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  if (typeof v === "number" && Number.isFinite(v)) {
    if (Number.isInteger(v) && v >= 1900 && v <= 2100) return `${v}-01-01`;
    if (v > 2100 && v < 100_000) {
      return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86_400_000).toISOString().slice(0, 10);
    }
    return null;
  }
  const s = cellText(cell);
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return valid(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(s);
  if (m) return valid(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{4})$/.exec(s);
  if (m) return valid(Number(m[1]), 1, 1);
  return null;
}

function valid(y: number, mo: number, d: number) {
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

export function parseStatus(text: string): DeviceStatus {
  const n = norm(text);
  if (!n) return "active";
  for (const status of ["out_of_service", "maintenance", "active"] as const) {
    if (STATUS_WORDS[status].some((w) => n === norm(w))) return status;
  }
  for (const status of ["out_of_service", "maintenance"] as const) {
    if (STATUS_WORDS[status].some((w) => n.includes(norm(w)))) return status;
  }
  return "active";
}

export type ImportDevice = {
  name: string;
  device_code: string | null;
  asset_number: string | null;
  serial_number: string | null;
  manufacturer: string | null;
  model: string | null;
  department: string | null;
  location: string | null;
  status: DeviceStatus;
  purchase_date: string | null;
  warranty_end: string | null;
  supplier: string | null;
  notes: string | null;
  extra: Record<string, string>;
};

type KeyParts = Pick<
  ImportDevice,
  "name" | "device_code" | "asset_number" | "serial_number" | "model" | "department" | "location"
>;

/** Identity used to spot the same device twice: device code, else serial, else asset number, else its description. */
export function deviceKey(d: KeyParts) {
  if (d.device_code) return `c:${norm(d.device_code)}`;
  if (d.serial_number) return `s:${norm(d.serial_number)}`;
  if (d.asset_number) return `a:${norm(d.asset_number)}`;
  return `n:${[d.name, d.model, d.department, d.location].map((x) => norm(x ?? "")).join("|")}`;
}

export type SkipReason = "noName" | "duplicateInFile" | "alreadyExists";
export type ImportResult = {
  total: number;
  valid: { row: number; device: ImportDevice }[];
  updates: { row: number; device: ImportDevice }[];
  skipped: { row: number; reason: SkipReason }[];
};

/**
 * Turn a sheet grid into devices. `headerIndex` is the 0-based header row; reported
 * row numbers are the 1-based numbers the user sees in the spreadsheet.
 */
export function buildImport(
  grid: Cell[][],
  headerIndex: number,
  mapping: Mapping,
  existingKeys: ReadonlySet<string>,
): ImportResult {
  const header = (grid[headerIndex] ?? []).map(cellText);
  const mapped = new Set(Object.values(mapping));
  const seen = new Set<string>();
  const result: ImportResult = { total: 0, valid: [], updates: [], skipped: [] };

  grid.slice(headerIndex + 1).forEach((cells, offset) => {
    if (cells.every((c) => cellText(c) === "")) return;
    result.total += 1;
    const row = headerIndex + offset + 2;
    const text = (field: ImportField) => {
      const index = mapping[field];
      return index === undefined ? "" : cellValue(cells[index]);
    };
    const orNull = (field: ImportField) => text(field) || null;
    const date = (field: ImportField) => {
      const index = mapping[field];
      return index === undefined ? null : parseDate(cells[index]);
    };

    const name = text("name");
    if (!name) {
      result.skipped.push({ row, reason: "noName" });
      return;
    }

    const extra: Record<string, string> = {};
    header.forEach((title, index) => {
      if (!title || mapped.has(index) || isIgnoredHeader(title)) return;
      const value = cellValue(cells[index]);
      if (value) extra[title] = value;
    });
    // A date we could not read is kept as written rather than lost.
    for (const field of DATE_FIELDS) {
      const index = mapping[field];
      if (index === undefined) continue;
      const written = cellText(cells[index]);
      const title = header[index];
      if (written && title && !parseDate(cells[index])) extra[title] = written;
    }

    const device: ImportDevice = {
      name,
      device_code: orNull("device_code"),
      asset_number: orNull("asset_number"),
      serial_number: orNull("serial_number"),
      manufacturer: orNull("manufacturer"),
      model: orNull("model"),
      department: orNull("department"),
      location: orNull("location"),
      status: parseStatus(text("status")),
      purchase_date: date("purchase_date"),
      warranty_end: date("warranty_end"),
      supplier: orNull("supplier"),
      notes: orNull("notes"),
      extra,
    };

    const key = deviceKey(device);
    if (seen.has(key)) {
      result.skipped.push({ row, reason: "duplicateInFile" });
    } else {
      seen.add(key);
      if (existingKeys.has(key)) {
        if (device.device_code) result.updates.push({ row, device });
        else result.skipped.push({ row, reason: "alreadyExists" });
      } else result.valid.push({ row, device });
    }
  });
  return result;
}

/** First row that looks like a header: at least two filled cells. */
export function guessHeaderIndex(grid: Cell[][]) {
  const index = grid.findIndex((row) => row.filter((c) => cellText(c) !== "").length >= 2);
  return index < 0 ? 0 : index;
}

/** Only mapped columns change; identity, unmapped values and history stay intact. */
export function mergeImportDevice(existing: ImportDevice, incoming: ImportDevice, mapping: Mapping): ImportDevice {
  const merged = { ...existing, extra: { ...existing.extra, ...incoming.extra } };
  for (const field of IMPORT_FIELDS) {
    if (mapping[field] !== undefined && field !== "device_code") {
      Object.assign(merged, { [field]: incoming[field] });
    }
  }
  return merged;
}
