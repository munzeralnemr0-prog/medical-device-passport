import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { departmentsQuery, departmentNames, departmentNameError } from "@/lib/departments";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  devices: Device[];
};

export function DepartmentManagerDialog({ open, onOpenChange, devices }: Props) {
  const queryClient = useQueryClient();
  const { data: catalog = [], error: catalogError } = useQuery({ ...departmentsQuery, enabled: open });
  const [newName, setNewName] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const departments = useMemo(() => {
    const counts = new Map<string, number>();
    for (const device of devices) {
      if (device.department) counts.set(device.department, (counts.get(device.department) ?? 0) + 1);
    }
    return departmentNames(catalog, devices).map((name) => ({ name, count: counts.get(name) ?? 0 }));
  }, [devices, catalog]);

  useEffect(() => {
    if (open) setDrafts(Object.fromEntries(departments.map(({ name }) => [name, name])));
  }, [open, departments]);

  function validate(name: string, original?: string) {
    const error = departmentNameError(name, departments.map((d) => d.name), original);
    if (error) toast.error(error === "empty" ? t.departments.emptyName : t.departments.exists);
    return !error;
  }

  async function add() {
    const name = newName.trim();
    if (!validate(name)) return;
    setBusy("adding");
    const { error } = await supabase.from("departments").insert({ name });
    setBusy("");
    if (error) {
      toast.error(error.code === "23505" ? t.departments.exists : t.common.error);
      return;
    }
    setNewName("");
    await queryClient.invalidateQueries({ queryKey: ["departments"] });
    toast.success(t.departments.added);
  }

  async function rename(original: string) {
    const name = (drafts[original] ?? "").trim();
    if (!validate(name, original)) return;
    if (name === original) return;
    setBusy(original);
    const registered = await supabase.from("departments").upsert({ name: original }, { onConflict: "name", ignoreDuplicates: true });
    const { error } = registered.error ? registered : await supabase.from("departments").update({ name }).eq("name", original);
    setBusy("");
    if (error) {
      toast.error(error.code === "23505" ? t.departments.exists : t.common.error);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["devices"] });
    await queryClient.invalidateQueries({ queryKey: ["departments"] });
    await queryClient.invalidateQueries({ queryKey: ["public-device"] });
    toast.success(t.departments.saved(name));
  }

  async function remove(name: string, count: number) {
    if (count > 0) {
      toast.error(t.departments.deleteEmptyOnly);
      return;
    }
    if (!window.confirm(t.departments.deleteConfirm(name))) return;
    setBusy(name);
    try {
      const { data, error } = await supabase.from("departments").delete().eq("name", name).select("id");
      if (error || !data?.length) {
        toast.error(error?.code === "23503" || (!error && !data?.length) ? t.departments.deleteEmptyOnly : t.common.error);
        await queryClient.invalidateQueries({ queryKey: ["devices"] });
      } else {
        toast.success(t.departments.deleted);
      }
      await queryClient.invalidateQueries({ queryKey: ["departments"] });
    } catch {
      toast.error(t.common.error);
    } finally {
      setBusy("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t.departments.title}</DialogTitle>
          <DialogDescription>{t.departments.lead}</DialogDescription>
        </DialogHeader>
        <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); void add(); }}>
          <label className="grid min-w-0 flex-1 gap-1.5">
            <span className="text-sm font-medium">{t.departments.newName}</span>
            <input className="field" value={newName} maxLength={200} onChange={(event) => setNewName(event.target.value)} />
          </label>
          <Button type="submit" disabled={busy !== "" || !newName.trim()}>{t.departments.add}</Button>
        </form>
        {catalogError && <p className="text-sm text-destructive">{t.common.error}</p>}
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
              <Button
                type="button"
                variant="destructive"
                aria-label={t.departments.deleteLabel(name)}
                title={count > 0 ? t.departments.deleteEmptyOnly : t.departments.deleteLabel(name)}
                disabled={busy !== ""}
                onClick={() => void remove(name, count)}
              >
                {t.common.delete}
              </Button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
