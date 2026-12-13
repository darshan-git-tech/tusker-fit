-- Tusker Fit Mysuru - initial schema

create type user_role as enum ('member', 'trainer', 'admin');
create type account_status as enum ('pending', 'active', 'rejected', 'suspended');
create type payment_mode as enum ('cash', 'upi', 'card', 'other');
create type meal_type as enum ('breakfast', 'lunch', 'snack', 'dinner');

-- ---------- profiles ----------
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone text,
  email text,
  role user_role not null default 'member',
  status account_status not null default 'pending',
  height_cm numeric,
  weight_kg numeric,
  goal text,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_status_idx on profiles (status);

-- ---------- helper functions ----------
create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and status = 'active');
$$;

create function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'trainer') and status = 'active');
$$;

create function is_active_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active');
$$;

-- create a pending profile whenever someone signs up
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, phone, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone',
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function handle_new_user();

-- members may edit their own details but never role/status.
-- auth.uid() is null for the SQL editor and service-role code, which stay unrestricted.
create function protect_profile_columns() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() and (new.role is distinct from old.role
      or new.status is distinct from old.status
      or new.rejection_reason is distinct from old.rejection_reason) then
    raise exception 'Not allowed to change role or status';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_protect
before update on profiles
for each row execute function protect_profile_columns();

-- ---------- memberships & payments ----------
create table membership_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  duration_days int not null check (duration_days > 0),
  price numeric not null check (price >= 0),
  active boolean not null default true
);

create table memberships (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references profiles (id) on delete cascade,
  plan_id uuid references membership_plans (id),
  plan_name text not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  created_by uuid references profiles (id),
  created_at timestamptz not null default now()
);

create index memberships_member_idx on memberships (member_id, end_date desc);

create table payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references profiles (id) on delete cascade,
  membership_id uuid references memberships (id) on delete set null,
  amount numeric not null check (amount >= 0),
  mode payment_mode not null default 'cash',
  paid_on date not null default current_date,
  receipt_no text,
  note text,
  recorded_by uuid references profiles (id),
  created_at timestamptz not null default now()
);

create index payments_member_idx on payments (member_id, paid_on desc);

-- ---------- banners & notifications ----------
create table banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_url text,
  link_url text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  sent_by uuid references profiles (id),
  audience uuid[],              -- null = all active members
  created_at timestamptz not null default now()
);

create table push_tokens (
  token text primary key,
  user_id uuid not null references profiles (id) on delete cascade,
  platform text,
  updated_at timestamptz not null default now()
);

-- ---------- calorie tracker ----------
create table food_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  serving text not null default '1 serving',
  calories numeric not null,
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  created_by uuid references profiles (id),   -- null = shared/seeded item
  created_at timestamptz not null default now()
);

create index food_items_name_idx on food_items (lower(name));

create table food_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references profiles (id) on delete cascade,
  food_item_id uuid references food_items (id) on delete set null,
  name text not null,
  quantity numeric not null default 1 check (quantity > 0),
  calories numeric not null,
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  meal meal_type not null default 'snack',
  logged_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index food_logs_member_day_idx on food_logs (member_id, logged_on);

create table water_logs (
  member_id uuid not null references profiles (id) on delete cascade,
  logged_on date not null default current_date,
  glasses int not null default 0 check (glasses >= 0),
  primary key (member_id, logged_on)
);

-- ---------- workout log ----------
create table workouts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references profiles (id) on delete cascade,
  title text,
  performed_on date not null default current_date,
  duration_min int,
  intensity smallint check (intensity between 1 and 10),
  note text,
  created_at timestamptz not null default now()
);

create index workouts_member_day_idx on workouts (member_id, performed_on desc);

create table workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references workouts (id) on delete cascade,
  exercise text not null,
  set_no int not null default 1,
  reps int,
  weight_kg numeric,
  created_at timestamptz not null default now()
);

create index workout_sets_workout_idx on workout_sets (workout_id);

-- ---------- row level security ----------
alter table profiles enable row level security;
alter table membership_plans enable row level security;
alter table memberships enable row level security;
alter table payments enable row level security;
alter table banners enable row level security;
alter table announcements enable row level security;
alter table push_tokens enable row level security;
alter table food_items enable row level security;
alter table food_logs enable row level security;
alter table water_logs enable row level security;
alter table workouts enable row level security;
alter table workout_sets enable row level security;

-- profiles
create policy "own profile read" on profiles for select using (id = auth.uid());
create policy "staff read profiles" on profiles for select using (is_staff());
create policy "own profile update" on profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "admin update profiles" on profiles for update using (is_admin()) with check (is_admin());

-- plans
create policy "read plans" on membership_plans for select using (auth.uid() is not null);
create policy "admin manage plans" on membership_plans for all using (is_admin()) with check (is_admin());

-- memberships
create policy "own memberships read" on memberships for select using (member_id = auth.uid());
create policy "staff read memberships" on memberships for select using (is_staff());
create policy "admin manage memberships" on memberships for all using (is_admin()) with check (is_admin());

-- payments
create policy "own payments read" on payments for select using (member_id = auth.uid());
create policy "admin manage payments" on payments for all using (is_admin()) with check (is_admin());

-- banners & announcements (visible to active members only)
create policy "active members read banners" on banners for select
  using (is_active_member() and active and starts_at <= now() and (ends_at is null or ends_at >= now()));
create policy "admin manage banners" on banners for all using (is_admin()) with check (is_admin());

create policy "active members read announcements" on announcements for select
  using (is_active_member() and (audience is null or auth.uid() = any (audience)));
create policy "admin manage announcements" on announcements for all using (is_admin()) with check (is_admin());

-- push tokens
create policy "own tokens" on push_tokens for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- food
create policy "read shared or own food" on food_items for select
  using (created_by is null or created_by = auth.uid() or is_admin());
create policy "insert own food" on food_items for insert with check (created_by = auth.uid() and is_active_member());
create policy "admin manage food" on food_items for all using (is_admin()) with check (is_admin());

create policy "own food logs" on food_logs for all
  using (member_id = auth.uid()) with check (member_id = auth.uid() and is_active_member());
create policy "staff read food logs" on food_logs for select using (is_staff());

create policy "own water logs" on water_logs for all
  using (member_id = auth.uid()) with check (member_id = auth.uid() and is_active_member());

-- workouts
create policy "own workouts" on workouts for all
  using (member_id = auth.uid()) with check (member_id = auth.uid() and is_active_member());
create policy "staff read workouts" on workouts for select using (is_staff());

create policy "own workout sets" on workout_sets for all
  using (exists (select 1 from workouts w where w.id = workout_id and w.member_id = auth.uid()))
  with check (exists (select 1 from workouts w where w.id = workout_id and w.member_id = auth.uid()));
create policy "staff read workout sets" on workout_sets for select using (is_staff());

-- ---------- storage bucket for banner images ----------
insert into storage.buckets (id, name, public) values ('banners', 'banners', true)
on conflict do nothing;

create policy "admin upload banners" on storage.objects for all
  using (bucket_id = 'banners' and is_admin())
  with check (bucket_id = 'banners' and is_admin());

-- ---------- seed: a few Indian foods ----------
insert into food_items (name, serving, calories, protein_g, carbs_g, fat_g) values
  ('Idli', '1 piece', 39, 2, 8, 0.2),
  ('Plain Dosa', '1 piece', 133, 3, 22, 3.7),
  ('Masala Dosa', '1 piece', 206, 4.5, 30, 8),
  ('Ragi Mudde', '1 ball (100 g)', 130, 3, 28, 0.5),
  ('Chapati', '1 piece', 104, 3, 18, 2.5),
  ('Steamed Rice', '1 cup (150 g)', 195, 4, 43, 0.4),
  ('Sambar', '1 cup', 110, 5, 17, 3),
  ('Dal (Toor)', '1 cup', 180, 10, 28, 3),
  ('Curd', '1 cup (200 g)', 120, 7, 9, 6),
  ('Boiled Egg', '1 piece', 78, 6, 0.6, 5),
  ('Chicken Curry', '1 cup', 240, 22, 6, 14),
  ('Paneer', '100 g', 265, 18, 3.5, 20),
  ('Banana', '1 medium', 105, 1.3, 27, 0.4),
  ('Whey Protein', '1 scoop (30 g)', 120, 24, 3, 1.5);
