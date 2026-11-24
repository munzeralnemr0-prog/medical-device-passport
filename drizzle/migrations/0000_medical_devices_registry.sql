create type public.app_role as enum ('admin', 'engineer');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin', 'engineer'))
$$;

create policy "Users read own profile, admins read all" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create policy "Users read own roles, admins read all" on public.user_roles
  for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Admins grant roles" on public.user_roles
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins revoke roles" on public.user_roles
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin') and user_id <> auth.uid());

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'))
  on conflict (id) do nothing;
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  asset_number text,
  serial_number text unique,
  manufacturer text,
  model text,
  department text,
  location text,
  status text not null default 'active' check (status in ('active', 'maintenance', 'out_of_service')),
  purchase_date date,
  warranty_end date,
  supplier text,
  notes text,
  extra jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.devices to authenticated;
grant all on public.devices to service_role;
alter table public.devices enable row level security;
create policy "Staff read devices" on public.devices for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff add devices" on public.devices for insert to authenticated with check (public.is_staff(auth.uid()));
create policy "Staff edit devices" on public.devices for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create policy "Staff delete devices" on public.devices for delete to authenticated using (public.is_staff(auth.uid()));

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger devices_touch before update on public.devices
  for each row execute function public.touch_updated_at();

create table public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.devices(id) on delete cascade,
  type text not null check (type in ('maintenance', 'calibration', 'repair', 'inspection')),
  performed_at date not null default current_date,
  performed_by text,
  description text,
  result text,
  next_due date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index maintenance_records_device_idx on public.maintenance_records (device_id, performed_at desc);
grant select, insert, update, delete on public.maintenance_records to authenticated;
grant all on public.maintenance_records to service_role;
alter table public.maintenance_records enable row level security;
create policy "Staff read records" on public.maintenance_records for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff add records" on public.maintenance_records for insert to authenticated with check (public.is_staff(auth.uid()));
create policy "Staff edit records" on public.maintenance_records for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create policy "Staff delete records" on public.maintenance_records for delete to authenticated using (public.is_staff(auth.uid()));

-- Public QR page: one device by its unguessable id, never the whole inventory.
create or replace function public.get_public_device(_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', d.id, 'name', d.name, 'asset_number', d.asset_number, 'serial_number', d.serial_number,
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
revoke execute on function public.get_public_device(uuid) from public;
grant execute on function public.get_public_device(uuid) to anon, authenticated, service_role;