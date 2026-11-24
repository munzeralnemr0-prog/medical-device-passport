import { useState } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { DeviceFormDialog } from "@/components/device-form-dialog";
import { RecordFormDialog } from "@/components/record-form-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { dueState, formatDate, upcomingDue, type PublicDevice } from "@/lib/devices";
import { getPublicDevice } from "@/lib/public-device.functions";
import { HOSPITAL_NAME, t } from "@/lib/strings";
import { cn } from "@/lib/utils";

const deviceQuery = (id: string) =>
  queryOptions({
    queryKey: ["public-device", id],
    queryFn: () => getPublicDevice({ data: { id } }),
  });

export const Route = createFileRoute("/d/$deviceId")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(deviceQuery(params.deviceId)),
  head: ({ loaderData }) => {
    const title = `${loaderData?.name ?? t.device.notFoundTitle} · ${HOSPITAL_NAME}`;
    const description = loaderData
      ? [loaderData.manufacturer, loaderData.model, loaderData.department].filter(Boolean).join(" · ") ||
        t.appDescription
      : t.device.notFoundText;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: DevicePage,
});

const INFO_FIELDS = [
  "device_code",
  "asset_number",
  "serial_number",
  "manufacturer",
  "model",
  "department",
  "location",
  "supplier",
  "purchase_date",
  "warranty_end",
] as const;

function DevicePage() {
  const { deviceId } = Route.useParams();
  const { data: device } = useSuspenseQuery(deviceQuery(deviceId));
  const { user, isStaff } = useAuth();

  return (
    <div className="min-h-screen pb-16">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Brand />
          {isStaff ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/devices">{t.nav.devices}</Link>
            </Button>
          ) : !user ? (
            <Button asChild variant="ghost" size="sm">
              <Link to="/auth" search={{ redirect: `/d/${deviceId}` }}>
                {t.device.engineerLogin}
              </Link>
            </Button>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-6">
        {device ? (
          <DeviceView device={device} isStaff={isStaff} performer={user?.name ?? user?.email ?? ""} />
        ) : (
          <div className="panel mt-10 p-8 text-center">
            <h1 className="text-2xl font-bold">{t.device.notFoundTitle}</h1>
            <p className="mt-2 text-muted-foreground">{t.device.notFoundText}</p>
          </div>
        )}
      </main>
    </div>
  );
}

function DeviceView({
  device,
  isStaff,
  performer,
}: {
  device: PublicDevice;
  isStaff: boolean;
  performer: string;
}) {
  const queryClient = useQueryClient();
  const navigate = Route.useNavigate();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const due = upcomingDue(device.records);
  const info = INFO_FIELDS.map((key) => {
    const raw = device[key];
    const value = key === "purchase_date" || key === "warranty_end" ? (raw ? formatDate(raw) : "") : raw;
    return { key, value };
  }).filter((row) => row.value);
  const extra = Object.entries(device.extra ?? {});

  async function removeRecord(id: string) {
    if (!window.confirm(t.record.deleteConfirm)) return;
    const { error } = await supabase.from("maintenance_records").delete().eq("id", id);
    if (error) {
      toast.error(t.common.error);
      return;
    }
    toast.success(t.common.deleted);
    await queryClient.invalidateQueries({ queryKey: ["public-device", device.id] });
  }

  return (
    <>
      <section className="panel p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <StatusBadge status={device.status} />
            <h1 className="mt-3 text-3xl font-bold leading-tight">{device.name}</h1>
            <p className="mt-1 text-muted-foreground">
              {[device.manufacturer, device.model].filter(Boolean).join(" · ")}
            </p>
          </div>
          {isStaff && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil />
              {t.device.edit}
            </Button>
          )}
        </div>

        {due.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {due.map((item) => {
              const state = dueState(item.date);
              return (
                <span
                  key={item.type}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium",
                    state === "overdue" && "bg-destructive/12 text-destructive",
                    state === "soon" && "bg-warning/25 text-warning-foreground",
                    state === "ok" && "bg-accent text-accent-foreground",
                  )}
                >
                  <CalendarClock className="size-4" />
                  {t.record.nextLabel} {t.recordType[item.type].toLocaleLowerCase(t.lang)}:{" "}
                  {formatDate(item.date)}
                  {state === "overdue" && ` · ${t.record.overdue}`}
                  {state === "soon" && ` · ${t.record.dueSoon}`}
                </span>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">{t.device.info}</h2>
        <dl className="panel mt-3 grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0">
          {info.map((row) => (
            <div key={row.key} className="px-5 py-3 sm:border-b sm:border-border">
              <dt className="text-xs text-muted-foreground">{t.fields[row.key]}</dt>
              <dd className="mt-0.5 font-medium break-words">{row.value}</dd>
            </div>
          ))}
          {device.notes && (
            <div className="px-5 py-3 sm:col-span-2">
              <dt className="text-xs text-muted-foreground">{t.fields.notes}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap">{device.notes}</dd>
            </div>
          )}
        </dl>
      </section>

      {extra.length > 0 && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">{t.device.extra}</h2>
          <dl className="panel mt-3 grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0">
            {extra.map(([label, value]) => (
              <div key={label} className="px-5 py-3 sm:border-b sm:border-border">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{t.device.history}</h2>
          {isStaff && (
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus />
              {t.record.add}
            </Button>
          )}
        </div>
        {device.records.length === 0 ? (
          <p className="panel mt-3 p-6 text-center text-muted-foreground">{t.record.empty}</p>
        ) : (
          <ol className="mt-3 space-y-3">
            {device.records.map((record) => (
              <li key={record.id} className="panel p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-secondary px-2 py-1 text-xs font-semibold text-secondary-foreground">
                      {t.recordType[record.type]}
                    </span>
                    <span className="text-sm font-medium">{formatDate(record.performed_at)}</span>
                  </div>
                  {isStaff && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t.common.delete}
                      onClick={() => removeRecord(record.id)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
                {record.description && (
                  <p className="mt-2 whitespace-pre-wrap text-sm">{record.description}</p>
                )}
                <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                  {record.performed_by && (
                    <div>
                      {t.record.performed_by}:{" "}
                      <span className="text-foreground">{record.performed_by}</span>
                    </div>
                  )}
                  {record.result && (
                    <div>
                      {t.record.result}: <span className="text-foreground">{record.result}</span>
                    </div>
                  )}
                  {record.next_due && (
                    <div>
                      {t.record.next_due}:{" "}
                      <span className="text-foreground">{formatDate(record.next_due)}</span>
                    </div>
                  )}
                </dl>
              </li>
            ))}
          </ol>
        )}
      </section>

      {isStaff && (
        <>
          <DeviceFormDialog
            open={editing}
            onOpenChange={setEditing}
            device={device}
            onDeleted={() => void navigate({ to: "/devices" })}
          />
          <RecordFormDialog
            open={adding}
            onOpenChange={setAdding}
            deviceId={device.id}
            performer={performer}
          />
        </>
      )}
    </>
  );
}
