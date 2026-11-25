import { Link } from "@tanstack/react-router";

import logo from "@/assets/akademi-logo.png.asset.json";
import { HOSPITAL_NAME, t } from "@/lib/strings";

export function Brand() {
  return (
    <Link to="/" className="flex items-center gap-3">
      <img
        src={logo.url}
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-lg border border-border bg-card object-cover"
      />
      <span className="leading-tight">
        <span className="block font-display text-sm font-semibold">{HOSPITAL_NAME}</span>
        <span className="block text-xs text-muted-foreground">{t.appName}</span>
      </span>
    </Link>
  );
}
