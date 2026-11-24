import { cn } from "@/lib/utils";
import type { DeviceStatus } from "@/lib/devices";
import { t } from "@/lib/strings";

const tone: Record<DeviceStatus, string> = {
  active: "bg-success/15 text-success",
  maintenance: "bg-warning/25 text-warning-foreground",
  out_of_service: "bg-destructive/12 text-destructive",
};
const dot: Record<DeviceStatus, string> = {
  active: "bg-success",
  maintenance: "bg-warning",
  out_of_service: "bg-destructive",
};

export function StatusBadge({ status, className }: { status: DeviceStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        tone[status],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dot[status])} />
      {t.status[status]}
    </span>
  );
}
