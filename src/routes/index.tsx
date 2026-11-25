import { createFileRoute, Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight } from "lucide-react";

import building from "@/assets/akademi-hastanesi-bina.png.asset.json";
import { Brand } from "@/components/brand";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { HOSPITAL_NAME, t } from "@/lib/strings";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: `${t.appName} · ${HOSPITAL_NAME}` },
      { name: "description", content: t.appDescription },
      { property: "og:title", content: `${t.appName} · ${HOSPITAL_NAME}` },
      { property: "og:description", content: t.appDescription },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="grid-paper min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Brand />
        <Button asChild variant="outline" size="sm">
          <Link to="/auth">{t.home.cta}</Link>
        </Button>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 lg:grid-cols-[1.15fr_1fr] lg:pt-16">
        <div>
          <h1 className="text-4xl font-bold leading-[1.05] sm:text-6xl">{t.home.title}</h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">{t.home.lead}</p>
          <Button asChild size="lg" className="mt-8">
            <Link to="/auth">
              {t.home.cta}
              <ArrowRight />
            </Link>
          </Button>

          <ol className="mt-12 grid gap-5 sm:grid-cols-3">
            {t.home.steps.map((step, i) => (
              <li key={step.title} className="border-t-2 border-primary/30 pt-4">
                <span className="font-display text-sm font-bold text-primary">0{i + 1}</span>
                <h2 className="mt-1 text-base font-semibold">{step.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="mx-auto w-full max-w-md">
          <img
            src={building.url}
            alt={HOSPITAL_NAME}
            width={500}
            height={300}
            className="aspect-[5/3] w-full rounded-2xl border border-border object-cover shadow-card"
          />
        <div className="panel relative -mt-10 ml-auto w-[92%] -rotate-2 p-6" aria-hidden="true">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">{HOSPITAL_NAME}</p>
              <p className="mt-1 font-display text-xl font-bold">{t.home.sampleDevice}</p>
              <p className="text-sm text-muted-foreground">{t.home.sampleDept}</p>
              <StatusBadge status="active" className="mt-3" />
            </div>
            <QRCodeSVG
              value="https://example.com/d/sample"
              size={104}
              bgColor="transparent"
              fgColor="currentColor"
              className="shrink-0 text-foreground"
            />
          </div>
          <div className="mt-6 space-y-3 border-t border-dashed border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t.recordType.calibration}</span>
              <span className="font-medium">12/03/2026</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t.recordType.maintenance}</span>
              <span className="font-medium">04/01/2026</span>
            </div>
          </div>
        </div>
        </div>
      </main>
    </div>
  );
}
