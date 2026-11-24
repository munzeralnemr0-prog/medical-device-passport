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
export function deviceUrl(origin: string, deviceId: string) {
  return `${origin.replace(/\/+$/, "")}/d/${deviceId}`;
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
