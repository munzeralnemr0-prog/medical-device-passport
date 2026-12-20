import { useMemo, useState, type ChangeEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  autoMap,
  buildImport,
  cellText,
  deviceKey,
  guessHeaderIndex,
  mergeImportDevice,
  type ImportDevice,
  IMPORT_FIELDS,
  type Cell,
  type ImportField,
  type Mapping,
} from "@/lib/device-import";
import { devicesQuery } from "@/lib/devices";
import { staffHead } from "@/lib/staff-head";
import { t } from "@/lib/strings";

export const Route = createFileRoute("/_authenticated/import")({
  head: () => staffHead(t.imp.title, t.imp.lead),
  component: ImportPage,
});

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 20_000;
const BATCH = 200;

type Sheets = Record<string, Cell[][]>;

async function readWorkbook(file: File): Promise<Sheets> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheets: Sheets = {};
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    const ref = sheet?.["!ref"];
    if (!sheet || !ref) continue;
    const range = XLSX.utils.decode_range(ref);
    if (range.e.r - range.s.r > MAX_ROWS) throw new Error("too-many-rows");
    const grid: Cell[][] = [];
    for (let r = range.s.r; r <= range.e.r; r++) {
      const row: Cell[] = [];
      for (let c = range.s.c; c <= range.e.c; c++) {
        const cell = sheet[XLSX.utils.encode_cell({ r, c })] as
          | { v?: unknown; w?: string }
          | undefined;
        // Keep the displayed text (w) for codes like 00123 and the raw value (v) for dates.
        row.push(cell?.w === undefined ? { v: cell?.v ?? "" } : { v: cell.v ?? "", w: cell.w });
      }
      grid.push(row);
    }
    sheets[name] = grid;
  }
  return sheets;
}

function ImportPage() {
  const queryClient = useQueryClient();
  const { data: devices = [], isSuccess: devicesReady } = useQuery(devicesQuery);
  const [fileName, setFileName] = useState("");
  const [sheets, setSheets] = useState<Sheets>({});
  const [sheetName, setSheetName] = useState("");
  const [headerIndex, setHeaderIndex] = useState(0);
  const [mapping, setMapping] = useState<Mapping>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  const grid = useMemo(() => sheets[sheetName] ?? [], [sheets, sheetName]);
  const headers = useMemo(() => (grid[headerIndex] ?? []).map(cellText), [grid, headerIndex]);
  const existingKeys = useMemo(() => new Set(devices.map(deviceKey)), [devices]);
  const result = useMemo(
    () =>
      mapping.name === undefined ? null : buildImport(grid, headerIndex, mapping, existingKeys),
    [grid, headerIndex, mapping, existingKeys],
  );

  function selectSheet(all: Sheets, name: string) {
    const next = all[name] ?? [];
    const index = guessHeaderIndex(next);
    setSheetName(name);
    setHeaderIndex(index);
    setMapping(autoMap((next[index] ?? []).map(cellText)));
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.error(t.imp.tooBig);
      return;
    }
    try {
      const all = await readWorkbook(file);
      const first = Object.keys(all)[0];
      if (!first) throw new Error("empty");
      setSheets(all);
      setFileName(file.name);
      setDone("");
      selectSheet(all, first);
    } catch (error) {
      toast.error(
        error instanceof Error && error.message === "too-many-rows"
          ? t.imp.tooManyRows
          : t.imp.readError,
      );
    }
  }

  function changeHeader(value: number) {
    const index = Math.min(Math.max(value - 1, 0), Math.max(grid.length - 1, 0));
    setHeaderIndex(index);
    setMapping(autoMap((grid[index] ?? []).map(cellText)));
  }

  function mapField(field: ImportField, value: string) {
    setMapping((current) => {
      const next = { ...current };
      delete next[field];
      if (value !== "") next[field] = Number(value);
      return next;
    });
  }

  async function runImport() {
    if (!result || result.valid.length + result.updates.length === 0) return;
    setBusy(true);
    let saved = 0;
    let failed = false;
    const existing = new Map(devices.map((device) => [deviceKey(device), device]));
    const rows = [...result.valid, ...result.updates].map(({ device }) => {
      const current = existing.get(deviceKey(device));
      if (!current) return device;
      return mergeImportDevice(
        { ...current, status: current.status as ImportDevice["status"], extra: (current.extra ?? {}) as Record<string, string> },
        device,
        mapping,
      );
    });
    for (let i = 0; i < rows.length; i += BATCH) {
      // The database refuses a repeated device code, so a retried import cannot duplicate.
      const { data, error } = await supabase
        .from("devices")
        .upsert(rows.slice(i, i + BATCH), { onConflict: "device_code", ignoreDuplicates: false })
        .select("id");
      if (error) {
        console.error(error);
        failed = true;
        break;
      }
      saved += data.length;
    }
    await queryClient.invalidateQueries({ queryKey: ["devices"] });
    await queryClient.invalidateQueries({ queryKey: ["public-device"] });
    setBusy(false);
    const message = t.imp.done(saved, result.total - saved);
    if (failed) toast.error(`${t.imp.failed} ${message}`);
    else toast.success(message);
    setDone(message);
    setSheets({});
    setFileName("");
  }

  const preview = result ? [...result.updates, ...result.valid].slice(0, 8) : [];
  const shownFields = IMPORT_FIELDS.filter((f) => mapping[f] !== undefined);

  return (
    <>
      <h1 className="text-3xl font-bold">{t.imp.title}</h1>
      <p className="text-sm text-muted-foreground">{t.imp.lead}</p>

      <label className="panel mt-5 flex cursor-pointer flex-col items-center gap-2 border-dashed p-8 text-center hover:bg-muted/50">
        <Upload className="size-6 text-primary" />
        <span className="font-medium">{fileName || t.imp.choose}</span>
        <span className="text-xs text-muted-foreground">.xlsx · .xls · .csv</span>
        <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={onFile} />
      </label>

      {done && (
        <div className="panel mt-5 flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="font-medium">{done}</p>
          <Button asChild>
            <Link to="/devices">{t.imp.goDevices}</Link>
          </Button>
        </div>
      )}

      {grid.length > 0 && (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="text-sm font-medium">{t.imp.sheet}</span>
              <select
                className="field"
                value={sheetName}
                onChange={(e) => selectSheet(sheets, e.target.value)}
              >
                {Object.keys(sheets).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5">
              <span className="text-sm font-medium">{t.imp.headerRow}</span>
              <input
                type="number"
                min={1}
                max={grid.length}
                className="field"
                value={headerIndex + 1}
                onChange={(e) => changeHeader(Number(e.target.value) || 1)}
              />
            </label>
          </div>

          <section className="panel mt-5 p-5">
            <h2 className="text-lg font-semibold">{t.imp.mapping}</h2>
            <p className="text-sm text-muted-foreground">{t.imp.unmappedNote}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {IMPORT_FIELDS.map((field) => (
                <label key={field} className="grid gap-1.5">
                  <span className="text-sm font-medium">
                    {t.fields[field]}
                    {field === "name" && <span className="text-destructive"> *</span>}
                  </span>
                  <select
                    className="field"
                    value={mapping[field] ?? ""}
                    onChange={(e) => mapField(field, e.target.value)}
                  >
                    <option value="">{t.imp.none}</option>
                    {headers.map((header, index) =>
                      header ? (
                        <option key={index} value={index}>
                          {header}
                        </option>
                      ) : null,
                    )}
                  </select>
                </label>
              ))}
            </div>
          </section>

          {!result ? (
            <p className="mt-5 rounded-lg bg-warning/25 px-4 py-3 text-sm text-warning-foreground">
              {t.imp.needName}
            </p>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    [t.imp.total, result.total],
                    [t.imp.valid, result.valid.length],
                    [t.imp.updated, result.updates.length],
                    [t.imp.skipped, result.skipped.length],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="panel p-4">
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="font-display text-2xl font-bold">{value}</p>
                  </div>
                ))}
              </div>

              {result.skipped.length > 0 && (
                <ul className="mt-3 max-h-40 overflow-y-auto rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
                  {result.skipped.slice(0, 100).map((s) => (
                    <li key={s.row}>
                      {t.imp.row} {s.row}: {t.imp.reasons[s.reason]}
                    </li>
                  ))}
                </ul>
              )}

              {preview.length > 0 && (
                <section className="mt-5">
                  <h2 className="text-lg font-semibold">{t.imp.preview}</h2>
                  <div className="panel mt-2 overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead className="border-b border-border text-xs text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 text-start font-medium">{t.imp.row}</th>
                          {shownFields.map((f) => (
                            <th key={f} className="px-3 py-2 text-start font-medium">
                              {t.fields[f]}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {preview.map(({ row, device }) => (
                          <tr key={row}>
                            <td className="px-3 py-2 text-muted-foreground">{row}</td>
                            {shownFields.map((f) => (
                              <td key={f} className="px-3 py-2">
                                {f === "status" ? t.status[device.status] : (device[f] ?? "—")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              <Button
                size="lg"
                className="mt-6"
                disabled={busy || !devicesReady || result.valid.length + result.updates.length === 0}
                onClick={runImport}
              >
                {busy ? t.imp.importing : t.imp.confirm(result.valid.length + result.updates.length)}
              </Button>
            </>
          )}
        </>
      )}
    </>
  );
}
