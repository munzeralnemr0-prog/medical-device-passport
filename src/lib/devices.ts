import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Device = Tables<"devices">;
export type DeviceStatus = "active" | "maintenance" | "out_of_service";
export type RecordType = "maintenance" | "calibration" | "repair" | "inspection";

export const STATUSES: DeviceStatus[] = ["active", "maintenance", "out_of_service"];
export const RECORD_TYPES: RecordType[] = ["maintenance", "calibration", "repair", "inspection"];

export type PublicRecord = {
  id: string;
  type: RecordType;
  performed_at: string;
  performed_by: string | null;
  description: string | null;
  result: string | null;
  next_due: string | null;
};

export type PublicDevice = {
  id: string;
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
  records: PublicRecord[];
};

/** The address encoded in a device's QR code. One device id, one address. */
export const PUBLIC_DEVICE_ORIGIN = "https://medical-device-passport.akademi-system.workers.dev";

export function isPreviewOrigin(origin: string) {
  const host = new URL(origin).hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  return host === "localhost" || host === "127.0.0.1" ||
    /(?:^|\.)(?:lovableproject\.com|lovableproject-dev\.com)$/.test(host) ||
    (/\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host) &&
      (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label) ||
       /^project--.+-dev$/.test(label) || /^live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?$/.test(label)));
}

export function deviceUrl(origin: string, deviceId: string) {
  const publicOrigin = isPreviewOrigin(origin) ? PUBLIC_DEVICE_ORIGIN : origin;
  return `${publicOrigin.replace(/\/+$/, "")}/d/${deviceId}`;
}

/** The code after the highest existing one, keeping its prefix and padding: AKD-000860 gives AKD-000861. */
export function nextDeviceCode(codes: Iterable<string | null | undefined>) {
  let best: { prefix: string; digits: string } | null = null;
  for (const code of codes) {
    const m = /^(.*?)(\d+)$/.exec(code?.trim() ?? "");
    if (!m) continue;
    const [, prefix = "", digits = ""] = m;
    if (!best || Number(digits) > Number(best.digits)) best = { prefix, digits };
  }
  if (!best) return "";
  return best.prefix + String(Number(best.digits) + 1).padStart(best.digits.length, "0");
}

export type CalibrationChange =
  | { kind: "none" }
  | { kind: "insert"; performed_at: string; next_due: string | null }
  | { kind: "update"; next_due: string | null };

/**
 * What the calibration dates on the device form mean for its history: a new date adds a
 * calibration record, the same date only moves that record's next due date.
 */
export function calibrationChange(
  latest: { performed_at: string; next_due: string | null } | null,
  form: { performed_at: string; next_due: string },
): CalibrationChange {
  if (!form.performed_at) return { kind: "none" };
  const next_due = form.next_due || null;
  if (latest && latest.performed_at.slice(0, 10) === form.performed_at) {
    return (latest.next_due?.slice(0, 10) ?? null) === next_due
      ? { kind: "none" }
      : { kind: "update", next_due };
  }
  return { kind: "insert", performed_at: form.performed_at, next_due };
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

export type DueState = "overdue" | "soon" | "ok";

export function dueState(iso: string, today = new Date()): DueState {
  const days = (new Date(`${iso.slice(0, 10)}T00:00:00Z`).getTime() - today.getTime()) / 86_400_000;
  if (days < 0) return "overdue";
  return days <= 30 ? "soon" : "ok";
}

/** Latest upcoming date per record type, taken from the newest record of each type. */
export function upcomingDue(records: PublicRecord[]) {
  const seen = new Set<RecordType>();
  const out: { type: RecordType; date: string }[] = [];
  for (const r of records) {
    if (seen.has(r.type)) continue;
    seen.add(r.type);
    if (r.next_due) out.push({ type: r.type, date: r.next_due });
  }
  return out;
}

// The Data API returns at most 1000 rows per request, so page through the inventory.
async function fetchAllDevices(): Promise<Device[]> {
  const size = 1000;
  const all: Device[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from("devices")
      .select("*")
      .order("device_code", { ascending: true, nullsFirst: false })
      .order("name")
      .order("id")
      .range(from, from + size - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < size) return all;
  }
}

export const devicesQuery = queryOptions({ queryKey: ["devices"], queryFn: fetchAllDevices });
