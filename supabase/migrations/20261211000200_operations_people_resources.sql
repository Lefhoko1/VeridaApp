-- Records, People & Business Resources: the people who work in the business, whether or not they
-- use Verida, and what the business owns, such as equipment, vehicles, buildings and livestock.
-- Flocks stay where they are and are shown here as one kind of resource.
--
-- Pay is private, so only owners and managers see the staff list. Assets are visible to anyone who
-- can see the records.

insert into authz.permissions (code, description) values
  ('people.view',   'See staff and their pay'),
  ('people.manage', 'Add and change staff'),
  ('assets.manage', 'Add and change business assets');
insert into authz.role_permissions (role, permission) values
  ('owner', 'people.view'), ('owner', 'people.manage'), ('owner', 'assets.manage'),
  ('manager', 'people.view'), ('manager', 'people.manage'), ('manager', 'assets.manage');

create table operations.staff (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references business.businesses (id) on delete cascade,
  full_name       text not null check (length(trim(full_name)) between 1 and 120),
  job_title       text check (char_length(job_title) <= 80),
  phone           text check (char_length(phone) <= 40),
  employment_type text not null default 'full_time'
                  check (employment_type in ('full_time', 'part_time', 'casual', 'contract', 'family')),
  pay_amount      numeric(14, 2) check (pay_amount is null or pay_amount >= 0),
  pay_period      text check (pay_period in ('hour', 'day', 'week', 'month')),
  start_on        date,
  end_on          date,
  status          text not null default 'active' check (status in ('active', 'left')),
  notes           text check (char_length(notes) <= 500),
  created_at      timestamptz not null default now(),
  created_by      uuid references identity.profiles (id),
  updated_at      timestamptz not null default now(),
  updated_by      uuid references identity.profiles (id),
  unique (id, business_id),
  check (end_on is null or start_on is null or end_on >= start_on),
  check ((pay_amount is null) = (pay_period is null))
);
create index staff_business_idx on operations.staff (business_id, status);

create table operations.assets (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references business.businesses (id) on delete cascade,
  name           text not null check (length(trim(name)) between 1 and 120),
  kind           text not null check (kind in ('equipment', 'vehicle', 'building', 'land', 'livestock', 'tools', 'other')),
  acquired_on    date,
  purchase_value numeric(14, 2) check (purchase_value is null or purchase_value >= 0),
  current_value  numeric(14, 2) check (current_value is null or current_value >= 0),
  condition      text not null default 'good' check (condition in ('new', 'good', 'fair', 'poor', 'out_of_service')),
  location       text check (char_length(location) <= 120),
  -- Who looks after it, from the staff list.
  keeper_id      uuid,
  status         text not null default 'in_use' check (status in ('in_use', 'disposed')),
  disposed_on    date,
  notes          text check (char_length(notes) <= 500),
  created_at     timestamptz not null default now(),
  created_by     uuid references identity.profiles (id),
  updated_at     timestamptz not null default now(),
  updated_by     uuid references identity.profiles (id),
  unique (id, business_id),
  foreign key (keeper_id, business_id) references operations.staff (id, business_id),
  check ((status = 'disposed') = (disposed_on is not null))
);
create index assets_business_idx on operations.assets (business_id, status);

create function operations.trim_people() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'staff' then
    new.full_name := trim(new.full_name);
    new.job_title := nullif(trim(new.job_title), '');
    new.phone := nullif(trim(new.phone), '');
    if new.status = 'left' and new.end_on is null then
      new.end_on := current_date;
    end if;
  else
    new.name := trim(new.name);
    new.location := nullif(trim(new.location), '');
  end if;
  new.notes := nullif(trim(new.notes), '');
  return new;
end $$;

create trigger trim_people before insert or update on operations.staff for each row execute function operations.trim_people();
create trigger trim_people before insert or update on operations.assets for each row execute function operations.trim_people();

select audit.enable_tracking('operations.staff');
select audit.enable_tracking('operations.assets');
alter table operations.staff enable row level security;
alter table operations.assets enable row level security;

create policy staff_read on operations.staff for select to authenticated
  using (authz.has_business_permission(business_id, 'people.view'));
create policy staff_insert on operations.staff for insert to authenticated
  with check (authz.has_business_permission(business_id, 'people.manage'));
create policy staff_update on operations.staff for update to authenticated
  using (authz.has_business_permission(business_id, 'people.manage'))
  with check (authz.has_business_permission(business_id, 'people.manage'));

create policy assets_read on operations.assets for select to authenticated
  using (authz.has_business_permission(business_id, 'records.view'));
create policy assets_insert on operations.assets for insert to authenticated
  with check (authz.has_business_permission(business_id, 'assets.manage'));
create policy assets_update on operations.assets for update to authenticated
  using (authz.has_business_permission(business_id, 'assets.manage'))
  with check (authz.has_business_permission(business_id, 'assets.manage'));

-- Nothing is deleted: a person leaves and an asset is disposed of, so history stays.
grant select on operations.staff, operations.assets to authenticated;
grant insert (business_id, full_name, job_title, phone, employment_type, pay_amount, pay_period, start_on, end_on, status, notes),
      update (full_name, job_title, phone, employment_type, pay_amount, pay_period, start_on, end_on, status, notes)
  on operations.staff to authenticated;
grant insert (business_id, name, kind, acquired_on, purchase_value, current_value, condition, location, keeper_id, status, disposed_on, notes),
      update (name, kind, acquired_on, purchase_value, current_value, condition, location, keeper_id, status, disposed_on, notes)
  on operations.assets to authenticated;
