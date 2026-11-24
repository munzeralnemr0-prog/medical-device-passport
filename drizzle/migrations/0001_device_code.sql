alter table public.devices add column device_code text unique;
alter table public.devices drop constraint if exists devices_serial_number_key;

create or replace function public.get_public_device(_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', d.id, 'device_code', d.device_code, 'name', d.name, 'asset_number', d.asset_number, 'serial_number', d.serial_number,
    'manufacturer', d.manufacturer, 'model', d.model, 'department', d.department, 'location', d.location,
    'status', d.status, 'purchase_date', d.purchase_date, 'warranty_end', d.warranty_end,
    'supplier', d.supplier, 'notes', d.notes, 'extra', d.extra,
    'records', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'performed_at', r.performed_at, 'performed_by', r.performed_by,
        'description', r.description, 'result', r.result, 'next_due', r.next_due
      ) order by r.performed_at desc, r.created_at desc)
      from public.maintenance_records r where r.device_id = d.id
    ), '[]'::jsonb)
  )
  from public.devices d where d.id = _id
$$;