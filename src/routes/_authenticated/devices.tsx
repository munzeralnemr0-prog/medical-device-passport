import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FileSpreadsheet, FolderPen, Pencil, Plus, Printer } from "lucide-react";

import { DepartmentManagerDialog } from "@/components/department-manager-dialog";
import { DeviceFormDialog } from "@/components/device-form-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { devicesQuery, STATUSES, type Device, type DeviceStatus } from "@/lib/devices";
import { staffHead } from "@/lib/staff-head";
import { departmentsQuery, departmentNames } from "@/lib/departments";
import { t } from "@/lib/strings";

export const Route = createFileRoute("/_authenticated/devices")({
  head: () => staffHead(t.list.title, t.appDescription),
  component: DevicesPage,
});

const PAGE = 50;

function DevicesPage() {
  const { data: devices = [], isLoading, error } = useQuery(devicesQuery);
  const { data: catalog = [] } = useQuery(departmentsQuery);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [departmentsOpen, setDepartmentsOpen] = useState(false);
  const [editing, setEditing] = useState<Device | null>(null);

  const departments = useMemo(
    () => departmentNames(catalog, devices),
    [catalog, devices],
  );
  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase(t.lang);
    return devices.filter(
      (d) =>
        (!department || d.department === department) &&
        (!status || d.status === status) &&
        (!q ||
          [d.name, d.device_code, d.serial_number, d.asset_number, d.model, d.manufacturer, ...Object.values(d.extra ?? {}).map(String)]
            .filter(Boolean)
            .some((v) => v!.toLocaleLowerCase(t.lang).includes(q))),
    );
  }, [devices, search, department, status]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages - 1);
  const rows = filtered.slice(current * PAGE, current * PAGE + PAGE);
  const reset = <T,>(setter: (v: T) => void) => (value: T) => {
    setter(value);
    setPage(0);
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t.list.title}</h1>
          <p className="text-sm text-muted-foreground">{t.list.count(filtered.length)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setDepartmentsOpen(true)}>
            <FolderPen />
            {t.departments.manage}
          </Button>
          <Button asChild variant="outline">
            <Link to="/import">
              <FileSpreadsheet />
              {t.nav.import}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/labels">
              <Printer />
              {t.nav.labels}
            </Link>
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus />
            {t.device.add}
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input
          type="search"
          className="field"
          placeholder={t.list.search}
          value={search}
          onChange={(e) => reset(setSearch)(e.target.value)}
        />
        <select
          className="field sm:w-52"
          value={department}
          onChange={(e) => reset(setDepartment)(e.target.value)}
        >
          <option value="">{t.list.allDepartments}</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select className="field sm:w-44" value={status} onChange={(e) => reset(setStatus)(e.target.value)}>
          <option value="">{t.list.allStatuses}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t.status[s]}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <p className="py-16 text-center text-muted-foreground">{t.common.loading}</p>
      ) : error ? (
        <p className="py-16 text-center text-destructive">{t.common.error}</p>
      ) : devices.length === 0 ? (
        <div className="panel mt-6 p-10 text-center">
          <h2 className="text-xl font-semibold">{t.list.emptyTitle}</h2>
          <p className="mt-1 text-muted-foreground">{t.list.emptyText}</p>
          <Button asChild className="mt-5">
            <Link to="/import">
              <FileSpreadsheet />
              {t.nav.import}
            </Link>
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">{t.list.noMatch}</p>
      ) : (
        <div className="panel mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-border text-start text-xs text-muted-foreground">
              <tr>
                {(["name", "model", "serial_number", "department", "status"] as const).map((key) => (
                  <th key={key} className="px-4 py-3 text-start font-medium">
                    {t.fields[key]}
                  </th>
                ))}
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((device) => (
                <tr key={device.id} className="hover:bg-muted/50">
                  <td className="px-4 py-3">
                    <Link
                      to="/d/$deviceId"
                      params={{ deviceId: device.id }}
                      className="font-semibold text-primary hover:underline"
                    >
                      {device.name}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {[device.device_code, device.manufacturer].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td className="px-4 py-3">{device.model ?? "—"}</td>
                  <td className="px-4 py-3 font-mono text-xs">{device.serial_number ?? "—"}</td>
                  <td className="px-4 py-3">{device.department ?? "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={device.status as DeviceStatus} />
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t.device.edit}
                      onClick={() => {
                        setEditing(device);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>
            {t.list.prev}
          </Button>
          <span className="text-muted-foreground">{t.list.page(current + 1, pages)}</span>
          <Button
            variant="outline"
            size="sm"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
          >
            {t.list.next}
          </Button>
        </div>
      )}

      <DepartmentManagerDialog open={departmentsOpen} onOpenChange={setDepartmentsOpen} devices={devices} />
      <DeviceFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        device={editing ? { ...editing, status: editing.status as DeviceStatus } : null}
      />
    </>
  );
}
