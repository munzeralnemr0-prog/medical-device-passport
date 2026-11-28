import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { resolveAppOrigin } from "@/lib/app-origin";
import type { Database } from "@/integrations/supabase/types";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
// Cloudflare's documented "always passes" test secret. Used ONLY by `vite dev`.
const TURNSTILE_TEST_SECRET = "1x0000000000000000000000000000000AA";

export type AuthTokens = { access_token: string; refresh_token: string };
export type AuthResult =
  | { ok: true; tokens: AuthTokens | null; needsEmailConfirmation?: boolean }
  | {
      ok: false;
      code: "captcha" | "invalid_credentials" | "unavailable" | "error";
      message?: string;
    };

const credentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(200),
  token: z.string().min(1).max(4096),
});
const originField = z.string().trim().url().max(200);
const signUpInput = credentials.extend({
  fullName: z.string().trim().min(1).max(120),
  origin: originField,
});
const resetInput = z.object({
  email: z.string().trim().email().max(254),
  token: z.string().min(1).max(4096),
  origin: originField,
});

/** Verifies a Turnstile token with Cloudflare. Fails closed when the secret is missing in production. */
async function verifyTurnstile(token: string, remoteIp: string | null): Promise<boolean> {
  const secret =
    process.env["TURNSTILE_SECRET_KEY"] || (import.meta.env.DEV ? TURNSTILE_TEST_SECRET : "");
  if (!secret) {
    console.error("[turnstile] TURNSTILE_SECRET_KEY is not configured");
    return false;
  }
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);
  try {
    const res = await fetch(SITEVERIFY_URL, { method: "POST", body });
    if (!res.ok) return false;
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch (error) {
    console.error("[turnstile] verification request failed", error);
    return false;
  }
}

function authClient() {
  const url = process.env["SUPABASE_URL"] ?? import.meta.env["VITE_SUPABASE_URL"];
  const key =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ?? import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Missing SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

/** Turnstile check first, then Supabase sign-in. The browser only receives the resulting session. */
export const signInWithTurnstile = createServerFn({ method: "POST" })
  .validator((input: unknown) => credentials.parse(input))
  .handler(async ({ data }): Promise<AuthResult> => {
    const request = getRequest();
    if (!(await verifyTurnstile(data.token, request.headers.get("cf-connecting-ip")))) {
      return { ok: false, code: "captcha" };
    }
    try {
      const { data: auth, error } = await authClient().auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });
      if (error || !auth.session) return { ok: false, code: "invalid_credentials" };
      return {
        ok: true,
        tokens: {
          access_token: auth.session.access_token,
          refresh_token: auth.session.refresh_token,
        },
      };
    } catch (error) {
      console.error(error);
      return { ok: false, code: "unavailable" };
    }
  });

/** Turnstile check first, then Supabase sign-up (new accounts have no staff role until granted). */
export const signUpWithTurnstile = createServerFn({ method: "POST" })
  .validator((input: unknown) => signUpInput.parse(input))
  .handler(async ({ data }): Promise<AuthResult> => {
    const request = getRequest();
    if (!(await verifyTurnstile(data.token, request.headers.get("cf-connecting-ip")))) {
      return { ok: false, code: "captcha" };
    }
    try {
      const origin = resolveAppOrigin(data.origin, request.url);
      const { data: auth, error } = await authClient().auth.signUp({
        email: data.email,
        password: data.password,
        options: { emailRedirectTo: `${origin}/auth`, data: { full_name: data.fullName } },
      });
      if (error) return { ok: false, code: "error", message: error.message };
      if (!auth.session) return { ok: true, tokens: null, needsEmailConfirmation: true };
      return {
        ok: true,
        tokens: {
          access_token: auth.session.access_token,
          refresh_token: auth.session.refresh_token,
        },
      };
    } catch (error) {
      console.error(error);
      return { ok: false, code: "unavailable" };
    }
  });

/** Turnstile check first, then a password-reset email. Always returns ok after a valid captcha so accounts are not enumerated. */
export const requestPasswordReset = createServerFn({ method: "POST" })
  .validator((input: unknown) => resetInput.parse(input))
  .handler(async ({ data }): Promise<AuthResult> => {
    const request = getRequest();
    if (!(await verifyTurnstile(data.token, request.headers.get("cf-connecting-ip")))) {
      return { ok: false, code: "captcha" };
    }
    try {
      const origin = resolveAppOrigin(data.origin, request.url);
      const { error } = await authClient().auth.resetPasswordForEmail(data.email, {
        redirectTo: `${origin}/reset-password`,
      });
      if (error) console.error("[auth] resetPasswordForEmail", error.message);
    } catch (error) {
      console.error(error);
    }
    return { ok: true, tokens: null };
  });
