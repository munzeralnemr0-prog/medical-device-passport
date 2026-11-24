import { Link } from "@tanstack/react-router";
import { QrCode } from "lucide-react";

import { HOSPITAL_NAME, t } from "@/lib/strings";

export function Brand() {
  return (
    <Link to="/" className="flex items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <QrCode className="size-5" />
      </span>
      <span className="leading-tight">
        <span className="block font-display text-sm font-semibold">{HOSPITAL_NAME}</span>
        <span className="block text-xs text-muted-foreground">{t.appName}</span>
      </span>
    </Link>
  );
}
