create extension if not exists pgcrypto;

create table if not exists public.households (
 id uuid primary key default gen_random_uuid(), name text not null,
 created_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists public.household_members (
 household_id uuid not null references public.households(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check(role in ('owner','member')),
 created_at timestamptz not null default now(), primary key(household_id,user_id)
);
create table if not exists public.inventory_items (
 id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households(id) on delete cascade,
 name text not null, quantity numeric(12,3) not null default 0 check(quantity>=0), unit text not null,
 category text, expires_on date, notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.recipes (
 id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households(id) on delete cascade,
 name text not null, description text, servings integer not null default 2 check(servings>0), minutes integer,
 instructions text, created_at timestamptz not null default now()
);
create table if not exists public.recipe_ingredients (
 id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households(id) on delete cascade,
 recipe_id uuid not null references public.recipes(id) on delete cascade, name text not null,
 quantity numeric(12,3) not null check(quantity>0), unit text not null, optional boolean not null default false
);
create table if not exists public.meal_plan_items (
 id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households(id) on delete cascade,
 recipe_id uuid references public.recipes(id) on delete set null, servings integer not null default 2 check(servings>0),
 planned_for date not null, meal_type text, notes text, created_at timestamptz not null default now()
);
create table if not exists public.shopping_items (
 id uuid primary key default gen_random_uuid(), household_id uuid not null references public.households(id) on delete cascade,
 name text not null, quantity numeric(12,3) not null default 1, unit text not null default 'buc',
 checked boolean not null default false, source text not null default 'manual', created_at timestamptz not null default now()
);
create or replace function public.is_household_member(target_household uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.household_members where household_id=target_household and user_id=auth.uid());
$$;
create or replace function public.create_household(household_name text)
returns uuid language plpgsql security definer set search_path=public as $$
declare new_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 insert into public.households(name,created_by) values(coalesce(nullif(trim(household_name),''),'Familia mea'),auth.uid()) returning id into new_id;
 insert into public.household_members(household_id,user_id,role) values(new_id,auth.uid(),'owner');
 return new_id;
end; $$;
grant execute on function public.create_household(text) to authenticated;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.inventory_items enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.meal_plan_items enable row level security;
alter table public.shopping_items enable row level security;
create policy "household members can read household" on public.households for select using(is_household_member(id));
create policy "members can read memberships" on public.household_members for select using(is_household_member(household_id));
create policy "members manage inventory" on public.inventory_items for all using(is_household_member(household_id)) with check(is_household_member(household_id));
create policy "members manage recipes" on public.recipes for all using(is_household_member(household_id)) with check(is_household_member(household_id));
create policy "members manage recipe ingredients" on public.recipe_ingredients for all using(is_household_member(household_id)) with check(is_household_member(household_id));
create policy "members manage meal plans" on public.meal_plan_items for all using(is_household_member(household_id)) with check(is_household_member(household_id));
create policy "members manage shopping" on public.shopping_items for all using(is_household_member(household_id)) with check(is_household_member(household_id));
create index if not exists inventory_household_idx on public.inventory_items(household_id);
create index if not exists recipes_household_idx on public.recipes(household_id);
create index if not exists meal_plan_date_idx on public.meal_plan_items(household_id,planned_for);
create index if not exists shopping_household_idx on public.shopping_items(household_id);