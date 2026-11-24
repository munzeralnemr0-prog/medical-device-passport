import { queryOptions, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Enums } from "@/integrations/supabase/types";

export type AppRole = Enums<"app_role">;
type AuthState = {
  user: { id: string; email: string | null; name: string | null } | null;
  roles: AppRole[];
};

export const authQuery = queryOptions({
  queryKey: ["auth"],
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<AuthState> => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return { user: null, roles: [] };
    const { data: rows } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const name = typeof meta["full_name"] === "string" ? meta["full_name"] : null;
    return {
      user: { id: user.id, email: user.email ?? null, name },
      roles: (rows ?? []).map((r) => r.role),
    };
  },
});

/** Session-driven UI state. Access itself is enforced by the database rules. */
export function useAuth() {
  const { data, isLoading } = useQuery(authQuery);
  const roles = data?.roles ?? [];
  const isAdmin = roles.includes("admin");
  return {
    user: data?.user ?? null,
    loading: isLoading,
    isAdmin,
    isStaff: isAdmin || roles.includes("engineer"),
  };
}
