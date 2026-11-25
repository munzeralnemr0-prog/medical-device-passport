import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { t } from "@/lib/strings";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth", search: { redirect: location.href } });
  },
  component: StaffLayout,
});

const linkClass =
  "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground";
const activeProps = { className: "bg-accent text-accent-foreground" };

function StaffLayout() {
  const { user, isStaff, isAdmin, loading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-40 border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
          <Brand />
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut />
              {t.auth.signOut}
            </Button>
          </div>
          {isStaff && (
            <nav className="flex w-full gap-1 overflow-x-auto">
              <Link to="/devices" className={linkClass} activeProps={activeProps}>
                {t.nav.devices}
              </Link>
              <Link to="/import" className={linkClass} activeProps={activeProps}>
                {t.nav.import}
              </Link>
              <Link to="/labels" className={linkClass} activeProps={activeProps}>
                {t.nav.labels}
              </Link>
              {isAdmin && (
                <Link to="/team" className={linkClass} activeProps={activeProps}>
                  {t.nav.team}
                </Link>
              )}
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {loading ? (
          <p className="py-16 text-center text-muted-foreground">{t.common.loading}</p>
        ) : isStaff ? (
          <Outlet />
        ) : (
          <div className="panel mx-auto mt-10 max-w-md p-8 text-center">
            <h1 className="text-2xl font-bold">{t.pending.title}</h1>
            <p className="mt-2 text-muted-foreground">{t.pending.text}</p>
          </div>
        )}
      </main>
    </div>
  );
}
