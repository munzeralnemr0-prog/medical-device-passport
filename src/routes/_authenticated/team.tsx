import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth, type AppRole } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { staffHead } from "@/lib/staff-head";
import { t } from "@/lib/strings";

export const Route = createFileRoute("/_authenticated/team")({
  head: () => staffHead(t.team.title, t.team.lead),
  component: TeamPage,
});

async function fetchTeam() {
  const [profiles, roles] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name").order("created_at"),
    supabase.from("user_roles").select("user_id, role"),
  ]);
  if (profiles.error) throw profiles.error;
  if (roles.error) throw roles.error;
  return profiles.data.map((p) => ({
    ...p,
    roles: roles.data.filter((r) => r.user_id === p.id).map((r) => r.role as AppRole),
  }));
}

function TeamPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { data: team = [], isLoading } = useQuery({
    queryKey: ["team"],
    queryFn: fetchTeam,
    enabled: isAdmin,
  });

  if (!isAdmin) return <p className="py-16 text-center text-muted-foreground">{t.team.adminOnly}</p>;

  async function setEngineer(userId: string, grant: boolean) {
    const { error } = grant
      ? await supabase.from("user_roles").insert({ user_id: userId, role: "engineer" })
      : await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", "engineer");
    if (error) toast.error(t.common.error);
    else toast.success(t.common.saved);
    await queryClient.invalidateQueries({ queryKey: ["team"] });
  }

  return (
    <>
      <h1 className="text-3xl font-bold">{t.team.title}</h1>
      <p className="text-sm text-muted-foreground">{t.team.lead}</p>
      {isLoading ? (
        <p className="py-16 text-center text-muted-foreground">{t.common.loading}</p>
      ) : (
        <ul className="panel mt-5 divide-y divide-border">
          {team.map((member) => {
            const admin = member.roles.includes("admin");
            const engineer = member.roles.includes("engineer");
            return (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-medium">{member.full_name || member.email}</p>
                  <p className="text-sm text-muted-foreground">{member.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                    {admin ? t.team.admin : engineer ? t.team.engineer : t.team.none}
                  </span>
                  {!admin && (
                    <Button
                      size="sm"
                      variant={engineer ? "outline" : "default"}
                      onClick={() => setEngineer(member.id, !engineer)}
                    >
                      {engineer ? t.team.revoke : t.team.grant}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
