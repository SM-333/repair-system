-- RepairTrack (no logins) database setup.
-- Run ONCE in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again, and safe if you already ran the older schema.sql.

-- ------------------------------------------------------------------ columns
alter table public.repairs add column if not exists repair_type text;
alter table public.repairs add column if not exists paid boolean not null default false;
alter table public.repairs add column if not exists paid_at timestamptz;
alter table public.repairs add column if not exists ready_at timestamptz;
alter table public.repairs add column if not exists collected_at timestamptz;
-- Added for: priority / due date, quote approval
alter table public.repairs add column if not exists priority text not null default 'Normal';
alter table public.repairs add column if not exists due_date date;
alter table public.repairs add column if not exists approved_at timestamptz;

-- New statuses (Quoted, Waiting for Parts, Awaiting Customer): remove an old status
-- check rule if there is one, so the new words are allowed.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.repairs'::regclass and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.repairs drop constraint %I', c.conname);
  end loop;
end $$;

-- Speeds up the customer history and the overdue / queue pages.
create index if not exists repairs_customer_id_idx on public.repairs (customer_id);
create index if not exists repairs_status_idx on public.repairs (status);

-- Repairs already Collected before this feature existed count as paid.
update public.repairs
   set paid = true, paid_at = coalesce(collected_at, created_at)
 where status = 'Collected' and paid = false and paid_at is null;

-- One customer per phone number (skipped with a notice if duplicates exist).
do $$
begin
  create unique index if not exists customers_phone_key on public.customers (phone);
exception when unique_violation then
  raise notice 'customers has duplicate phone numbers - merge them, then add the unique index.';
end $$;

-- ------------------------------------------------------------------- access
-- No logins: the site talks to Supabase with the public key, so the public key
-- needs read / add / edit rights on these two tables. Only the signed-in ADMIN can delete (last policy).
-- Keep the Netlify IP allowlist on: it is what keeps strangers out of the site.

alter table public.customers enable row level security;
alter table public.repairs   enable row level security;

do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
     where schemaname = 'public' and tablename in ('customers', 'repairs')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy customers_select on public.customers for select to anon, authenticated using (true);
create policy customers_insert on public.customers for insert to anon, authenticated with check (true);
create policy customers_update on public.customers for update to anon, authenticated using (true) with check (true);

create policy repairs_select on public.repairs for select to anon, authenticated using (true);
create policy repairs_insert on public.repairs for insert to anon, authenticated with check (true);
create policy repairs_update on public.repairs for update to anon, authenticated using (true) with check (true);

-- Only the admin login can delete repairs. The admin is a Supabase Auth user
-- (Authentication -> Users -> Add user, tick "Auto Confirm User"). The email below must
-- match ADMIN_ACCOUNTS in js/config.js. Nobody else (shop, technician, the public key) can delete.
create policy repairs_admin_delete on public.repairs
  for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@1.com');

-- Same for customer records (the admin deletes a customer together with their repairs).
create policy customers_admin_delete on public.customers
  for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@1.com');

-- Phone brand (optional drop-down on the create page; used for analysis later).
alter table public.repairs add column if not exists phone_brand text;

-- Phone number is optional: allow customers without one (no effect if already allowed).
alter table public.customers alter column phone drop not null;
