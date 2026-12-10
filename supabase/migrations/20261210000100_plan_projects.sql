-- Plan, Tasks & Projects: a project groups the tasks that together deliver one piece of work, such
-- as building a new layer house. A project is optional. Most tasks stand alone and nothing asks for
-- one. A project's progress is counted here from its tasks, never in the app.

insert into authz.permissions (code, description) values
  ('plan.projects', 'Create and manage projects');
insert into authz.role_permissions (role, permission) values
  ('owner', 'plan.projects'), ('manager', 'plan.projects');

create table plan.projects (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references business.businesses (id) on delete cascade,
  name          text not null check (length(trim(name)) between 1 and 120),
  description   text check (char_length(description) <= 1000),
  -- The goal the project serves, if any.
  goal_id       uuid,
  status        text not null default 'active'
                check (status in ('planned', 'active', 'on_hold', 'completed', 'cancelled')),
  status_reason text check (char_length(status_reason) <= 300),
  start_on      date,
  target_on     date,
  created_at    timestamptz not null default now(),
  created_by    uuid references identity.profiles (id),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references identity.profiles (id),
  unique (id, business_id),
  foreign key (goal_id, business_id) references plan.goals (id, business_id),
  check (target_on is null or start_on is null or target_on >= start_on)
);
create index projects_business_status_idx on plan.projects (business_id, status);

create function plan.validate_project() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.name := trim(new.name);
  new.description := nullif(trim(new.description), '');
  new.status_reason := nullif(trim(new.status_reason), '');
  if new.status = 'cancelled' and new.status_reason is null then
    raise exception 'Say why the project is cancelled.' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger validate_project before insert or update on plan.projects
  for each row execute function plan.validate_project();

-- A task may belong to one project of its own business.
alter table plan.tasks add column project_id uuid;
alter table plan.tasks
  add constraint tasks_project_fk foreign key (project_id, business_id) references plan.projects (id, business_id);
create index tasks_project_idx on plan.tasks (project_id) where project_id is not null;

-- A finished or cancelled project takes no new tasks. Tasks already in it stay.
create function plan.check_task_project() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.project_id is not null and (tg_op = 'INSERT' or new.project_id is distinct from old.project_id) then
    if exists (select 1 from plan.projects p where p.id = new.project_id and p.status in ('completed', 'cancelled')) then
      raise exception 'This project is closed, so it takes no new tasks.' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;

create trigger check_task_project before insert or update of project_id on plan.tasks
  for each row execute function plan.check_task_project();

-- Each project's tasks, counted. Cancelled tasks are left out, as everywhere in Plan. Runs as the
-- caller, so row-level security decides what is counted.
create function plan.project_progress(p_business_id uuid)
returns table (project_id uuid, total_tasks int, done_tasks int, open_tasks int, overdue_tasks int, blocked_tasks int)
language sql stable set search_path = '' as $$
  select p.id,
         count(t.id) filter (where t.status <> 'cancelled')::int,
         count(t.id) filter (where t.status = 'completed')::int,
         count(t.id) filter (where t.status in ('not_started', 'in_progress', 'blocked'))::int,
         count(t.id) filter (where t.status in ('not_started', 'in_progress', 'blocked')
                               and t.due_on < plan.business_today(p.business_id))::int,
         count(t.id) filter (where t.status = 'blocked')::int
    from plan.projects p
    left join plan.tasks t on t.project_id = p.id
   where p.business_id = p_business_id
   group by p.id;
$$;
grant execute on function plan.project_progress(uuid) to authenticated;

select audit.enable_tracking('plan.projects');
alter table plan.projects enable row level security;

create policy projects_read on plan.projects for select to authenticated
  using (authz.has_business_permission(business_id, 'plan.view'));
create policy projects_insert on plan.projects for insert to authenticated
  with check (authz.has_business_permission(business_id, 'plan.projects'));
create policy projects_update on plan.projects for update to authenticated
  using (authz.has_business_permission(business_id, 'plan.projects'))
  with check (authz.has_business_permission(business_id, 'plan.projects'));

-- Projects are closed or cancelled rather than deleted, so their history stays.
grant select on plan.projects to authenticated;
grant insert (business_id, name, description, goal_id, status, status_reason, start_on, target_on) on plan.projects to authenticated;
grant update (name, description, goal_id, status, status_reason, start_on, target_on) on plan.projects to authenticated;
grant insert (project_id), update (project_id) on plan.tasks to authenticated;
