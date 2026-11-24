import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { HOSPITAL_NAME, t } from "@/lib/strings";

const RETURN_KEY = "auth-return-to";
const safePath = (path: string | null | undefined) =>
  path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/auth")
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

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const { user } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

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
    setBusy(true);
    setNotice("");
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) toast.error(t.auth.failed);
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth`,
          data: { full_name: fullName.trim() },
        },
      });
      if (error) toast.error(error.message);
      else if (!data.session) setNotice(t.auth.checkEmail);
    }
    setBusy(false);
  }

  async function social(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) toast.error(t.auth.failed);
  }

  return (
    <div className="grid-paper flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6">
        <Brand />
      </div>
      <div className="panel w-full max-w-sm p-6">
        <h1 className="text-2xl font-bold">{t.auth.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t.auth.subtitle}</p>

        <div className="mt-6 grid gap-2">
          <Button type="button" variant="google" className="h-10 w-full" onClick={() => social("google")}>
            <GoogleLogo />
            {t.auth.google}
          </Button>
          <Button type="button" variant="outline" className="h-10 w-full" onClick={() => social("lovable")}>
            <LovableMark className="size-[18px]" />
            {t.auth.lovable}
          </Button>
        </div>

        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          {t.auth.or}
          <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={submit} className="grid gap-3">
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
          {notice && (
            <p className="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">{notice}</p>
          )}
          <Button type="submit" className="h-10" disabled={busy}>
            {mode === "in" ? t.auth.signIn : t.auth.signUp}
          </Button>
        </form>

        <button
          type="button"
          className="mt-4 w-full cursor-pointer text-center text-sm text-primary hover:underline"
          onClick={() => {
            setMode(mode === "in" ? "up" : "in");
            setNotice("");
          }}
        >
          {mode === "in" ? t.auth.toSignUp : t.auth.toSignIn}
        </button>
      </div>
      <Link to="/" className="mt-6 text-sm text-muted-foreground hover:text-foreground">
        {t.auth.backHome}
      </Link>
    </div>
  );
}
