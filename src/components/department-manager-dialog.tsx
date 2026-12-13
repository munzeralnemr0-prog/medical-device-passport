import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Device } from "@/lib/devices";
import { t } from "@/lib/strings";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  devices: Device[];
};

export function DepartmentManagerDialog({ open, onOpenChange, devices }: Props) {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const departments = useMemo(() => {
    const counts = new Map<string, number>();
    for (const device of devices) {
      if (device.department) counts.set(device.department, (counts.get(device.department) ?? 0) + 1);
    }
    return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, t.lang));
  }, [devices]);

  useEffect(() => {
    if (open) setDrafts(Object.fromEntries(departments.map(({ name }) => [name, name])));
  }, [open, departments]);

  async function rename(original: string) {
    const name = (drafts[original] ?? "").trim();
    if (!name) {
      toast.error(t.departments.emptyName);
      return;
    }
    if (name === original) return;
    if (departments.some(({ name: other }) => other !== original && other.toLocaleLowerCase(t.lang) === name.toLocaleLowerCase(t.lang))) {
      toast.error(t.departments.exists);
      return;
    }
    setBusy(original);
    const { error } = await supabase.from("devices").update({ department: name }).eq("department", original);
    setBusy("");
    if (error) {
      toast.error(t.common.error);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["devices"] });
    await queryClient.invalidateQueries({ queryKey: ["public-device"] });
    toast.success(t.departments.saved(name));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t.departments.title}</DialogTitle>
          <DialogDescription>{t.departments.lead}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          {departments.map(({ name, count }) => (
            <div key={name} className="flex items-end gap-2">
              <label className="grid min-w-0 flex-1 gap-1.5">
                <span className="text-xs text-muted-foreground">{t.list.count(count)}</span>
                <input
                  className="field"
                  value={drafts[name] ?? name}
                  maxLength={200}
                  aria-label={name}
                  onChange={(event) => setDrafts((current) => ({ ...current, [name]: event.target.value }))}
                />
              </label>
              <Button
                type="button"
                variant="outline"
                disabled={busy !== "" || !(drafts[name] ?? name).trim() || (drafts[name] ?? name).trim() === name}
                onClick={() => void rename(name)}
              >
                {busy === name ? t.common.saving : t.common.save}
              </Button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
