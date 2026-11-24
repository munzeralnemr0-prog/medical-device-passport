import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { Printer, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { devicesQuery, deviceUrl } from "@/lib/devices";
import { staffHead } from "@/lib/staff-head";
import { HOSPITAL_NAME, t } from "@/lib/strings";

export const Route = createFileRoute("/_authenticated/labels")({
  head: () => staffHead(t.labels.title, t.labels.lead),
  component: LabelsPage,
});

function LabelsPage() {
  const { data: devices = [], isLoading } = useQuery(devicesQuery);
  const [department, setDepartment] = useState("");
  const [search, setSearch] = useState("");
  const origin = window.location.origin;
  const isPreview = /localhost|127\.0\.0\.1|preview--|lovableproject/.test(window.location.host);

  const departments = useMemo(
    () => [...new Set(devices.map((d) => d.department).filter((d): d is string => !!d))].sort(),
    [devices],
  );
  const shown = useMemo(() => {
    const q = search.trim().toLocaleLowerCase(t.lang);
    return devices.filter(
      (d) =>
        (!department || d.department === department) &&
        (!q ||
          [d.name, d.device_code, d.serial_number, d.asset_number]
            .filter(Boolean)
            .some((v) => v!.toLocaleLowerCase(t.lang).includes(q))),
    );
  }, [devices, department, search]);

  return (
    <>
      <div className="no-print">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">{t.labels.title}</h1>
            <p className="text-sm text-muted-foreground">
              {t.labels.lead} · {t.list.count(shown.length)}
            </p>
          </div>
          <Button onClick={() => window.print()} disabled={shown.length === 0}>
            <Printer />
            {t.labels.print}
          </Button>
        </div>
        {isPreview && (
          <p className="mt-4 flex items-start gap-2 rounded-lg bg-warning/25 px-4 py-3 text-sm text-warning-foreground">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            {t.labels.previewWarning}
          </p>
        )}
        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
          <input
            type="search"
            className="field"
            placeholder={t.list.search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="field sm:w-52"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          >
            <option value="">{t.list.allDepartments}</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <p className="py-16 text-center text-muted-foreground">{t.common.loading}</p>
      ) : shown.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">{t.list.noMatch}</p>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 print:mt-0 print:grid-cols-3 print:gap-2">
          {shown.map((device) => (
            <div key={device.id} className="qr-label">
              <QRCodeSVG
                value={deviceUrl(origin, device.id)}
                size={92}
                level="M"
                bgColor="#ffffff"
                fgColor="#000000"
                className="shrink-0"
              />
              <div className="min-w-0 text-xs leading-snug">
                <p className="font-medium text-muted-foreground">{HOSPITAL_NAME}</p>
                <p className="mt-0.5 font-display text-sm font-bold text-foreground">{device.name}</p>
                {device.device_code && <p className="font-mono font-semibold">{device.device_code}</p>}
                {device.model && <p>{device.model}</p>}
                {device.serial_number && <p className="font-mono">SN: {device.serial_number}</p>}
                {device.department && <p>{device.department}</p>}
                <p className="mt-1 text-[10px] text-muted-foreground">{t.labels.scan}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
