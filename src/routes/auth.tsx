import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Turnstile, TURNSTILE_SITE_KEY } from "@/components/turnstile";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  requestPasswordReset,
  signInWithTurnstile,
  signUpWithTurnstile,
  type AuthResult,
} from "@/lib/auth.functions";
import { HOSPITAL_NAME, t } from "@/lib/strings";

const RETURN_KEY = "auth-return-to";
const safePath = (path: string | null | undefined) =>
  path &&
  path.startsWith("/") &&
  !path.startsWith("//") &&
  !path.startsWith("/auth") &&
  !path.startsWith("/reset-password")
    ? path
    : "/devices";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const value = search["redirect"];
    return typeof value === "string" ? { redirect: value } : {};
  },
  head: () => ({
    meta: [
      { title: `${t.auth.title} · ${HOSPITAL_NAME}` },
      { name: "description", content: t.auth.subtitle },
      { property: "og:title", content: `${t.auth.title} · ${HOSPITAL_NAME}` },
      { property: "og:description", content: t.auth.subtitle },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const { user } = useAuth();
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);

  // Remember where the visitor was headed; every sign-in method returns through this page.
  useEffect(() => {
    if (search.redirect) sessionStorage.setItem(RETURN_KEY, search.redirect);
  }, [search.redirect]);

  useEffect(() => {
    if (!user) return;
    const target = safePath(search.redirect ?? sessionStorage.getItem(RETURN_KEY));
    sessionStorage.removeItem(RETURN_KEY);
    router.history.replace(target);
  }, [user, search.redirect, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!captcha) {
      toast.error(t.auth.captchaRequired);
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const result: AuthResult =
        mode === "in"
          ? await signInWithTurnstile({ data: { email, password, token: captcha } })
          : mode === "up"
            ? await signUpWithTurnstile({
                data: {
                  email,
                  password,
                  fullName: fullName.trim(),
                  token: captcha,
                  origin: window.location.origin,
                },
              })
            : await requestPasswordReset({
                data: { email, token: captcha, origin: window.location.origin },
              });
      if (!result.ok) {
        toast.error(
          result.code === "captcha"
            ? t.auth.captchaFailed
            : result.code === "error" && result.message
              ? result.message
              : t.auth.failed,
        );
      } else if (result.tokens) {
        const { error } = await supabase.auth.setSession(result.tokens);
        if (error) toast.error(t.auth.failed);
      } else if (mode === "reset") {
        setNotice(t.auth.forgotSent);
      } else if (result.needsEmailConfirmation) {
        setNotice(t.auth.checkEmail);
      }
    } catch {
      toast.error(t.auth.failed);
    } finally {
      // Turnstile tokens are single-use: always request a new challenge.
      setCaptcha(null);
      setCaptchaKey((k) => k + 1);
      setBusy(false);
    }
  }

  return (
    <div className="grid-paper flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6">
        <Brand />
      </div>
      <div className="panel w-full max-w-sm p-6">
        <h1 className="text-2xl font-bold">
          {mode === "reset" ? t.auth.forgotTitle : t.auth.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "reset" ? t.auth.forgotSubtitle : t.auth.subtitle}
        </p>

        <form onSubmit={submit} className="mt-6 grid gap-3">
          {mode === "up" && (
            <label className="grid gap-1.5">
              <span className="text-sm font-medium">{t.auth.fullName}</span>
              <input
                className="field"
                required
                maxLength={120}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </label>
          )}
          <label className="grid gap-1.5">
            <span className="text-sm font-medium">{t.auth.email}</span>
            <input
              type="email"
              className="field"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {mode !== "reset" && (
            <label className="grid gap-1.5">
              <span className="text-sm font-medium">{t.auth.password}</span>
              <input
                type="password"
                className="field"
                required
                minLength={8}
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {notice && (
            <p className="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
              {notice}
            </p>
          )}
          {TURNSTILE_SITE_KEY ? (
            <Turnstile onToken={setCaptcha} resetKey={captchaKey} />
          ) : (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {t.auth.captchaMissing}
            </p>
          )}
          <Button type="submit" className="h-10" disabled={busy || !captcha}>
            {mode === "in" ? t.auth.signIn : mode === "up" ? t.auth.signUp : t.auth.forgotSubmit}
          </Button>
        </form>

        {mode === "in" && (
          <button
            type="button"
            className="mt-4 w-full cursor-pointer text-center text-sm text-primary hover:underline"
            onClick={() => {
              setMode("reset");
              setNotice("");
              setPassword("");
            }}
          >
            {t.auth.forgotPassword}
          </button>
        )}
        <button
          type="button"
          className="mt-4 w-full cursor-pointer text-center text-sm text-primary hover:underline"
          onClick={() => {
            setMode(mode === "in" ? "up" : "in");
            setNotice("");
          }}
        >
          {mode === "in" ? t.auth.toSignUp : t.auth.backToSignIn}
        </button>
      </div>
      <Link to="/" className="mt-6 text-sm text-muted-foreground hover:text-foreground">
        {t.auth.backHome}
      </Link>
    </div>
  );
}
