import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";

import logo from "@/assets/akademi-logo.png.asset.json";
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
        <div className="mt-6 grid gap-3 md:grid-cols-2 print:mt-0 print:grid-cols-2 print:gap-[4mm]">
          {shown.map((device) => (
            <div key={device.id} className="qr-label">
              <QRCodeSVG
                value={deviceUrl(origin, device.id)}
                size={200}
                level="H"
                bgColor="#ffffff"
                fgColor="#000000"
                imageSettings={{ src: logo.url, width: 42, height: 42, excavate: true }}
              />
              <div className="min-w-0">
                <p className="font-medium">{HOSPITAL_NAME}</p>
                <p className="qr-label-name mt-1">{device.name}</p>
                {device.device_code && <p className="qr-label-code font-mono">{device.device_code}</p>}
                {device.model && <p>{device.model}</p>}
                {device.serial_number && (
                  <p className="font-mono [overflow-wrap:anywhere]">SN:&nbsp;{device.serial_number}</p>
                )}
                {device.department && <p>{device.department}</p>}
                <p className="mt-1 text-[0.85em]">{t.labels.scan}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
