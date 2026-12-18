ALTER POLICY "Staff delete empty departments" ON public.departments RENAME TO "Staff delete departments";
ALTER POLICY "Staff delete departments" ON public.departments USING ((SELECT public.is_staff((SELECT auth.uid()))));
CREATE OR REPLACE FUNCTION public.prevent_occupied_department_delete() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  UPDATE public.devices SET department = NULL WHERE department = OLD.name;
  RETURN OLD;
END;
$$;
COMMENT ON FUNCTION public.prevent_occupied_department_delete() IS 'Clears device department assignments on department deletion, preserving devices and all history. Runs under caller RLS.';