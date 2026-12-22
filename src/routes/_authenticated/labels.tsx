import { useMemo, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";

import logo from "@/assets/akademi-logo.png.asset.json";
import { Printer, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { devicesQuery, deviceUrl, isPreviewOrigin, PUBLIC_DEVICE_ORIGIN } from "@/lib/devices";
import { departmentsQuery, departmentNames } from "@/lib/departments";
import { LABEL_SIZES, LABEL_SIZE_IDS, type LabelSize } from "@/lib/labels";
import { staffHead } from "@/lib/staff-head";
import { HOSPITAL_NAME, t } from "@/lib/strings";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/labels")({
  head: () => staffHead(t.labels.title, t.labels.lead),
  component: LabelsPage,
});

function LabelsPage() {
  const { data: devices = [], isLoading } = useQuery(devicesQuery);
  const { data: catalog = [] } = useQuery(departmentsQuery);
  const [department, setDepartment] = useState("");
  const [search, setSearch] = useState("");
  const [printOpen, setPrintOpen] = useState(false);
  const [labelSize, setLabelSize] = useState<LabelSize>("standard");
  const origin = PUBLIC_DEVICE_ORIGIN;
  const isPreview = isPreviewOrigin(window.location.origin);
  const size = LABEL_SIZES[labelSize];
  const labelStyle = {
    "--label-columns": size.columns,
    "--label-qr-size": `${size.qrMm}mm`,
    "--label-font-size": `${size.fontPt}pt`,
    "--label-padding": `${size.paddingMm}mm`,
    "--label-gap": `${size.gapMm}mm`,
  } as CSSProperties;

  const departments = useMemo(
    () => departmentNames(catalog, devices),
    [catalog, devices],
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

  function printLabels() {
    setPrintOpen(false);
    // Print only once the size dialog and its dark backdrop have left the page;
    // printing while they fade out leaves the sheets washed out or blank.
    const started = Date.now();
    const waitForDialog = () => {
      const open = document.querySelector('[role="dialog"], [data-print-backdrop]');
      if (open && Date.now() - started < 2000) window.setTimeout(waitForDialog, 50);
      else window.print();
    };
    window.setTimeout(waitForDialog, 50);
  }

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
          <Button onClick={() => setPrintOpen(true)} disabled={shown.length === 0}>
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
        <div className="labels-grid mt-6 print:mt-0" style={labelStyle}>
          {shown.map((device) => (
            <div key={device.id} className={cn("qr-label", labelSize === "mini" && "qr-label-compact")}>
              <QRCodeSVG
                value={deviceUrl(origin, device.id)}
                size={200}
                level="H"
                bgColor="#ffffff"
                fgColor="#000000"
                imageSettings={{
                  src: typeof logo === "string" ? logo : (logo as { url: string }).url,
                  width: 42,
                  height: 42,
                  excavate: true,
                }}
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

      <Dialog open={printOpen} onOpenChange={setPrintOpen}>
        <DialogContent className="no-print sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t.labels.sizeTitle}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            {LABEL_SIZE_IDS.map((id) => (
              <Button
                key={id}
                type="button"
                variant="outline"
                aria-pressed={labelSize === id}
                className={cn(
                  "h-auto justify-start px-4 py-3",
                  labelSize === id && "border-primary bg-accent text-accent-foreground",
                )}
                onClick={() => setLabelSize(id)}
              >
                {t.labels.sizes[id]}
              </Button>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" onClick={printLabels}>
              <Printer />
              {t.labels.printSelected}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
