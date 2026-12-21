import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import {
  calibrationChange,
  devicesQuery,
  nextDeviceCode,
  STATUSES,
  type DeviceStatus,
} from "@/lib/devices";
import { t } from "@/lib/strings";
import { departmentsQuery, departmentNames } from "@/lib/departments";

const TEXT_FIELDS = [
  "name",
  "device_code",
  "asset_number",
  "serial_number",
  "manufacturer",
  "model",
  "department",
  "supplier",
] as const;
const DATE_FIELDS = ["purchase_date", "warranty_end"] as const;
type Key = (typeof TEXT_FIELDS)[number] | (typeof DATE_FIELDS)[number] | "notes";

export type EditableDevice = { id: string; status: DeviceStatus } & Record<Key, string | null>;

type LatestCalibration = { id: string; performed_at: string; next_due: string | null };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  device?: EditableDevice | null;
  onDeleted?: () => void;
};

const blank = () =>
  Object.fromEntries([...TEXT_FIELDS, ...DATE_FIELDS, "notes"].map((k) => [k, ""])) as Record<
    Key,
    string
  >;

export function DeviceFormDialog({ open, onOpenChange, device, onDeleted }: Props) {
  const queryClient = useQueryClient();
  const { data: catalog = [] } = useQuery({ ...departmentsQuery, enabled: open });
  const names = departmentNames(catalog, queryClient.getQueryData(devicesQuery.queryKey) ?? []);
  const [values, setValues] = useState(blank);
  const [status, setStatus] = useState<DeviceStatus>("active");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The device's newest calibration record; its dates are shown and edited in this form.
  const [latestCal, setLatestCal] = useState<LatestCalibration | null>(null);
  const [cal, setCal] = useState({ performed_at: "", next_due: "" });
  const [calReady, setCalReady] = useState(false);

  useEffect(() => {
    if (!open) return;
    const next = blank();
    if (device) for (const key of Object.keys(next) as Key[]) next[key] = device[key] ?? "";
    else {
      // A new device continues the numbering of the existing ones.
      const known = queryClient.getQueryData(devicesQuery.queryKey) ?? [];
      next.device_code = nextDeviceCode(known.map((d) => d.device_code));
    }
    setValues(next);
    setStatus(device?.status ?? "active");
    setConfirmDelete(false);
    setLatestCal(null);
    setCal({ performed_at: "", next_due: "" });
    setCalReady(!device);
    if (!device) return;
    let cancelled = false;
    void supabase
      .from("maintenance_records")
      .select("id, performed_at, next_due")
      .eq("device_id", device.id)
      .eq("type", "calibration")
      .order("performed_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setLatestCal(data);
        setCal({
          performed_at: data?.performed_at.slice(0, 10) ?? "",
          next_due: data?.next_due?.slice(0, 10) ?? "",
        });
        setCalReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, device, queryClient]);

  const set = (key: Key, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["devices"] });
    await queryClient.invalidateQueries({ queryKey: ["public-device"] });
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const orNull = (key: Key) => values[key].trim() || null;
    const payload = {
      name: values.name.trim(),
      device_code: orNull("device_code"),
      asset_number: orNull("asset_number"),
      serial_number: orNull("serial_number"),
      manufacturer: orNull("manufacturer"),
      model: orNull("model"),
      department: orNull("department"),
      supplier: orNull("supplier"),
      purchase_date: orNull("purchase_date"),
      warranty_end: orNull("warranty_end"),
      notes: orNull("notes"),
      status,
    };
    if (!payload.name) return;
    setBusy(true);
    const saved = device
      ? await supabase.from("devices").update(payload).eq("id", device.id).select("id").single()
      : await supabase.from("devices").insert(payload).select("id").single();
    if (saved.error) {
      setBusy(false);
      toast.error(saved.error.code === "23505" ? t.device.duplicateCode : t.common.error);
      return;
    }
    const change = calReady ? calibrationChange(latestCal, cal) : { kind: "none" as const };
    const calResult =
      change.kind === "insert"
        ? await supabase.from("maintenance_records").insert({
            device_id: saved.data.id,
            type: "calibration",
            performed_at: change.performed_at,
            next_due: change.next_due,
          })
        : change.kind === "update" && latestCal
          ? await supabase
              .from("maintenance_records")
              .update({ next_due: change.next_due })
              .eq("id", latestCal.id)
          : null;
    setBusy(false);
    if (calResult?.error) {
      toast.error(t.common.error);
      await refresh();
      return;
    }
    toast.success(t.common.saved);
    await refresh();
    onOpenChange(false);
  }

  async function remove() {
    if (!device) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("devices").delete().eq("id", device.id);
    setBusy(false);
    if (error) {
      toast.error(t.common.error);
      return;
    }
    toast.success(t.common.deleted);
    await refresh();
    onOpenChange(false);
    onDeleted?.();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{device ? t.device.editTitle : t.device.add}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          {TEXT_FIELDS.map((key) => (
            <label key={key} className={key === "name" ? "grid gap-1.5 sm:col-span-2" : "grid gap-1.5"}>
              <span className="text-sm font-medium">{t.fields[key]}</span>
              <input
                className="field"
                value={values[key]}
                required={key === "name"}
                maxLength={200}
                list={key === "department" ? "device-departments" : undefined}
                onChange={(e) => set(key, e.target.value)}
              />
            </label>
          ))}
          <datalist id="device-departments">
            {names.map((name) => <option key={name} value={name} />)}
          </datalist>
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">{t.fields.status}</span>
            <select
              className="field"
              value={status}
              onChange={(e) => setStatus(e.target.value as DeviceStatus)}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t.status[s]}
                </option>
              ))}
            </select>
          </label>
          {DATE_FIELDS.map((key) => (
            <label key={key} className="grid gap-1.5">
              <span className="text-sm font-medium">{t.fields[key]}</span>
              <input
                type="date"
                className="field"
                value={values[key]}
                onChange={(e) => set(key, e.target.value)}
              />
            </label>
          ))}
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">{t.fields.last_calibration}</span>
            <input
              type="date"
              className="field"
              value={cal.performed_at}
              disabled={!calReady}
              required={cal.next_due !== ""}
              onChange={(e) => setCal((c) => ({ ...c, performed_at: e.target.value }))}
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">{t.fields.next_calibration}</span>
            <input
              type="date"
              className="field"
              value={cal.next_due}
              disabled={!calReady}
              onChange={(e) => setCal((c) => ({ ...c, next_due: e.target.value }))}
            />
          </label>
          <label className="grid gap-1.5 sm:col-span-2">
            <span className="text-sm font-medium">{t.fields.notes}</span>
            <textarea
              className="field"
              value={values.notes}
              maxLength={2000}
              onChange={(e) => set("notes", e.target.value)}
            />
          </label>
          <DialogFooter className="gap-2 sm:col-span-2 sm:justify-between">
            {device ? (
              <Button type="button" variant="destructive" disabled={busy} onClick={remove}>
                {confirmDelete ? t.device.deleteConfirm : t.device.delete}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? t.common.saving : t.common.save}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
