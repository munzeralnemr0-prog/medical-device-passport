import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { HOSPITAL_NAME, t } from "@/lib/strings";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { code?: string } => {
    const value = search["code"];
    return typeof value === "string" && value.length > 0 ? { code: value } : {};
  },
  head: () => ({
    meta: [
      { title: `${t.auth.resetTitle} · ${HOSPITAL_NAME}` },
      { name: "description", content: t.auth.resetSubtitle },
      { property: "og:title", content: `${t.auth.resetTitle} · ${HOSPITAL_NAME}` },
      { property: "og:description", content: t.auth.resetSubtitle },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function clearRecoveryParams() {
  const url = new URL(window.location.href);
  url.searchParams.delete("code");
  url.hash = "";
  window.history.replaceState(window.history.state, "", url.pathname + url.search);
}

function ResetPasswordPage() {
  const { code } = Route.useSearch();
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "ready" | "invalid">("loading");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    async function recover() {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (cancelled) return;
        if (error) {
          setStatus("invalid");
          return;
        }
        clearRecoveryParams();
        setStatus("ready");
        return;
      }

      const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
        if (cancelled) return;
        if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) {
          clearRecoveryParams();
          setStatus("ready");
        }
      });
      unsubscribe = () => sub.subscription.unsubscribe();

      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      if (hash.get("error") || hash.get("error_code") || hash.get("error_description")) {
        setStatus("invalid");
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) {
        clearRecoveryParams();
        setStatus("ready");
        return;
      }

      // Implicit links put tokens in the hash; give the client a moment to parse them.
      if (hash.get("access_token") || hash.get("type") === "recovery") {
        window.setTimeout(async () => {
          if (cancelled) return;
          const again = await supabase.auth.getSession();
          if (cancelled) return;
          if (again.data.session) {
            clearRecoveryParams();
            setStatus("ready");
          } else {
            setStatus("invalid");
          }
        }, 600);
        return;
      }

      setStatus("invalid");
    }

    void recover();
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [code]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      toast.error(t.auth.resetTooShort);
      return;
    }
    if (password !== confirm) {
      toast.error(t.auth.resetMismatch);
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message || t.auth.resetFailed);
      return;
    }
    toast.success(t.auth.resetSuccess);
    void router.history.replace("/devices");
  }

  return (
    <div className="grid-paper flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6">
        <Brand />
      </div>
      <div className="panel w-full max-w-sm p-6">
        <h1 className="text-2xl font-bold">{t.auth.resetTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t.auth.resetSubtitle}</p>

        {status === "loading" ? (
          <p className="mt-6 text-sm text-muted-foreground">{t.common.loading}</p>
        ) : status === "invalid" ? (
          <div className="mt-6 grid gap-4">
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {t.auth.resetInvalid}
            </p>
            <Button asChild className="h-10">
              <Link to="/auth">{t.auth.backToSignIn}</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-3">
            <label className="grid gap-1.5">
              <span className="text-sm font-medium">{t.auth.resetPassword}</span>
              <input
                type="password"
                className="field"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-sm font-medium">{t.auth.resetConfirm}</span>
              <input
                type="password"
                className="field"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
            <Button type="submit" className="h-10" disabled={busy}>
              {t.auth.resetSubmit}
            </Button>
          </form>
        )}
      </div>
      <Link to="/auth" className="mt-6 text-sm text-muted-foreground hover:text-foreground">
        {t.auth.backToSignIn}
      </Link>
    </div>
  );
}
