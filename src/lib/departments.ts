import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const departmentsQuery = queryOptions({
  queryKey: ["departments"],
  queryFn: async () => {
    const { data, error } = await supabase.from("departments").select("id, name").order("name");
    if (error) throw error;
    return data;
  },
});

export function departmentNames(catalog: { name: string }[], devices: { department: string | null }[]) {
  return [...new Set([...catalog.map((d) => d.name), ...devices.map((d) => d.department).filter((d): d is string => !!d)])]
    .sort((a, b) => a.localeCompare(b, "tr"));
}

export function departmentNameError(name: string, names: string[], original?: string) {
  if (!name.trim()) return "empty";
  if (names.some((other) => other !== original && other.toLocaleLowerCase("tr") === name.trim().toLocaleLowerCase("tr"))) return "duplicate";
  return null;
}