GRANT DELETE ON public.departments TO authenticated;
CREATE POLICY "Staff delete empty departments" ON public.departments FOR DELETE TO authenticated USING ((SELECT public.is_staff((SELECT auth.uid()))) AND NOT EXISTS (SELECT 1 FROM public.devices WHERE department = departments.name));
CREATE FUNCTION public.prevent_occupied_department_delete() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.devices WHERE department = OLD.name) THEN
    RAISE EXCEPTION 'Department still contains devices' USING ERRCODE = '23503';
  END IF;
  RETURN OLD;
END;
$$;
CREATE TRIGGER department_delete_guard BEFORE DELETE ON public.departments FOR EACH ROW EXECUTE FUNCTION public.prevent_occupied_department_delete();