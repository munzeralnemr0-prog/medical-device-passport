// Build configuration. The @lovable.dev/vite-tanstack-config wrapper provides the TanStack Start,
// React, Tailwind, tsconfig-paths and Nitro plugins (Nitro builds a Cloudflare Worker by default).
// Do not add those plugins again here or the build breaks with duplicates.
import { loadEnv } from "vite";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Public (non-secret) Supabase settings are written into the Worker's `vars` at build time so
// `wrangler deploy` is reproducible. Secrets (TURNSTILE_SECRET_KEY) are never put here.
const env = loadEnv("production", process.cwd(), "");
const vars: Record<string, string> = {};
if (env["VITE_SUPABASE_URL"]) vars["SUPABASE_URL"] = env["VITE_SUPABASE_URL"];
if (env["VITE_SUPABASE_PUBLISHABLE_KEY"]) {
  vars["SUPABASE_PUBLISHABLE_KEY"] = env["VITE_SUPABASE_PUBLISHABLE_KEY"];
}

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    server: { entry: "server" },
  },
  nitro: {
    // `wrangler` is a valid Nitro cloudflare option but missing from the wrapper's type.
    cloudflare: {
      wrangler: { name: "medical-device-passport", vars },
    } as Record<string, unknown>,
  },
});
