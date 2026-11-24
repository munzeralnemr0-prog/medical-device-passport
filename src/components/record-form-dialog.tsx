import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
import { RECORD_TYPES, type RecordType } from "@/lib/devices";
import { t } from "@/lib/strings";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deviceId: string;
  performer: string;
};

const today = () => new Date().toISOString().slice(0, 10);

export function RecordFormDialog({ open, onOpenChange, deviceId, performer }: Props) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<RecordType>("maintenance");
  const [performedAt, setPerformedAt] = useState(today);
  const [performedBy, setPerformedBy] = useState(performer);
  const [description, setDescription] = useState("");
  const [result, setResult] = useState("");
  const [nextDue, setNextDue] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType("maintenance");
    setPerformedAt(today());
    setPerformedBy(performer);
    setDescription("");
    setResult("");
    setNextDue("");
  }, [open, performer]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("maintenance_records").insert({
      device_id: deviceId,
      type,
      performed_at: performedAt,
      performed_by: performedBy.trim() || null,
      description: description.trim() || null,
      result: result.trim() || null,
      next_due: nextDue || null,
    });
    setBusy(false);
    if (error) {
      toast.error(t.common.error);
      return;
    }
    toast.success(t.common.saved);
    await queryClient.invalidateQueries({ queryKey: ["public-device", deviceId] });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.record.title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">{t.record.type}</span>
            <select className="field" value={type} onChange={(e) => setType(e.target.value as RecordType)}>
              {RECORD_TYPES.map((r) => (
                <option key={r} value={r}>
                  {t.recordType[r]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">{t.record.performed_at}</span>
            <input
              type="date"
              required
              className="field"
              value={performedAt}
              onChange={(e) => setPerformedAt(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 sm:col-span-2">
            <span className="text-sm font-medium">{t.record.performed_by}</span>
            <input
              className="field"
              maxLength={200}
              value={performedBy}
              onChange={(e) => setPerformedBy(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 sm:col-span-2">
            <span className="text-sm font-medium">{t.record.description}</span>
            <textarea
              className="field"
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">{t.record.result}</span>
            <input
              className="field"
              maxLength={300}
              value={result}
              onChange={(e) => setResult(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">{t.record.next_due}</span>
            <input
              type="date"
              className="field"
              value={nextDue}
              onChange={(e) => setNextDue(e.target.value)}
            />
          </label>
          <DialogFooter className="gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? t.common.saving : t.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
