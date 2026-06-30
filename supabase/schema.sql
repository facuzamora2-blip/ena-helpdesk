-- ============================================================
-- ENA HELP DESK — Schema completo para Supabase
-- Ejecutar en: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- 1. Extensiones necesarias
create extension if not exists "uuid-ossp";

-- ============================================================
-- 2. TABLA PROFILES (extiende auth.users)
-- ============================================================
create table public.profiles (
  id          uuid references auth.users(id) on delete cascade primary key,
  email       text unique not null,
  full_name   text not null default '',
  role        text not null default 'solicitante'
                check (role in ('solicitante','analista','supervisor','admin')),
  department  text default '',
  avatar_url  text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Trigger: crear profile automáticamente cuando alguien se registra
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'role', 'solicitante')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: actualizar updated_at en profiles
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================================================
-- 3. TABLA CATEGORIES
-- ============================================================
create table public.categories (
  id                  uuid default uuid_generate_v4() primary key,
  name                text not null,
  color               text not null default '#2563EB',
  default_assignee_id uuid references public.profiles(id) on delete set null,
  sla_hours           integer not null default 40,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now()
);

-- ============================================================
-- 4. TABLA SUBCATEGORIES
-- ============================================================
create table public.subcategories (
  id          uuid default uuid_generate_v4() primary key,
  category_id uuid not null references public.categories(id) on delete cascade,
  name        text not null,
  is_active   boolean not null default true
);

-- ============================================================
-- 5. SECUENCIA Y FUNCIÓN PARA NUMERACIÓN DE TICKETS
-- ============================================================
create sequence if not exists public.ticket_seq start 1;

create or replace function public.generate_ticket_number()
returns text language plpgsql as $$
begin
  return 'ENA-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.ticket_seq')::text, 4, '0');
end;
$$;

-- ============================================================
-- 6. TABLA TICKETS
-- ============================================================
create table public.tickets (
  id               uuid default uuid_generate_v4() primary key,
  ticket_number    text unique not null default public.generate_ticket_number(),
  title            text not null,
  description      text not null default '',
  category_id      uuid references public.categories(id) on delete set null,
  subcategory_id   uuid references public.subcategories(id) on delete set null,
  priority         text not null default 'media'
                     check (priority in ('baja','media','alta','urgente')),
  status           text not null default 'abierto'
                     check (status in ('abierto','en_analisis','pendiente_info','en_proceso','resuelto','cerrado')),
  requester_id     uuid not null references public.profiles(id),
  assignee_id      uuid references public.profiles(id) on delete set null,
  due_date         date,
  resolved_at      timestamptz,
  closed_at        timestamptz,
  first_response_at timestamptz,
  is_escalated     boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create trigger tickets_updated_at before update on public.tickets
  for each row execute function public.set_updated_at();

-- ============================================================
-- 7. TABLA COMMENTS
-- ============================================================
create table public.comments (
  id          uuid default uuid_generate_v4() primary key,
  ticket_id   uuid not null references public.tickets(id) on delete cascade,
  author_id   uuid not null references public.profiles(id),
  body        text not null,
  is_internal boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Trigger: registrar first_response_at cuando el analista/supervisor comenta
create or replace function public.handle_first_response()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_assignee_id uuid;
  v_author_role text;
begin
  select assignee_id into v_assignee_id from public.tickets where id = new.ticket_id;
  select role into v_author_role from public.profiles where id = new.author_id;

  if (new.author_id = v_assignee_id or v_author_role in ('supervisor','admin'))
     and not new.is_internal then
    update public.tickets
    set first_response_at = coalesce(first_response_at, now())
    where id = new.ticket_id and first_response_at is null;
  end if;
  return new;
end;
$$;

create trigger on_comment_created
  after insert on public.comments
  for each row execute function public.handle_first_response();

-- ============================================================
-- 8. TABLA TICKET_HISTORY
-- ============================================================
create table public.ticket_history (
  id          uuid default uuid_generate_v4() primary key,
  ticket_id   uuid not null references public.tickets(id) on delete cascade,
  changed_by  uuid not null references public.profiles(id),
  field_name  text not null,
  old_value   text,
  new_value   text,
  changed_at  timestamptz not null default now()
);

-- Trigger: auto-registrar cambios en tickets
create or replace function public.handle_ticket_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- status
  if old.status is distinct from new.status then
    insert into public.ticket_history(ticket_id, changed_by, field_name, old_value, new_value)
    values(new.id, auth.uid(), 'status', old.status, new.status);
    if new.status = 'resuelto' then
      new.resolved_at = now();
    end if;
    if new.status = 'cerrado' then
      new.closed_at = now();
    end if;
  end if;
  -- priority
  if old.priority is distinct from new.priority then
    insert into public.ticket_history(ticket_id, changed_by, field_name, old_value, new_value)
    values(new.id, auth.uid(), 'priority', old.priority, new.priority);
  end if;
  -- assignee
  if old.assignee_id is distinct from new.assignee_id then
    insert into public.ticket_history(ticket_id, changed_by, field_name, old_value, new_value)
    values(new.id, auth.uid(), 'assignee_id',
      (select full_name from public.profiles where id = old.assignee_id),
      (select full_name from public.profiles where id = new.assignee_id));
  end if;
  return new;
end;
$$;

create trigger on_ticket_updated
  before update on public.tickets
  for each row execute function public.handle_ticket_change();

-- ============================================================
-- 9. TABLA ATTACHMENTS
-- ============================================================
create table public.attachments (
  id          uuid default uuid_generate_v4() primary key,
  ticket_id   uuid not null references public.tickets(id) on delete cascade,
  comment_id  uuid references public.comments(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id),
  file_name   text not null,
  file_url    text not null,
  file_size   bigint,
  mime_type   text,
  created_at  timestamptz not null default now()
);

-- ============================================================
-- 10. ROW LEVEL SECURITY
-- ============================================================

alter table public.profiles    enable row level security;
alter table public.categories  enable row level security;
alter table public.subcategories enable row level security;
alter table public.tickets     enable row level security;
alter table public.comments    enable row level security;
alter table public.ticket_history enable row level security;
alter table public.attachments enable row level security;

-- Helper: obtener el rol del usuario actual
create or replace function public.current_user_role()
returns text language sql security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

-- PROFILES
create policy "Usuarios ven su propio perfil" on public.profiles
  for select using (id = auth.uid());
create policy "Admin y supervisor ven todos los perfiles" on public.profiles
  for select using (public.current_user_role() in ('admin','supervisor'));
create policy "Solo admin modifica roles" on public.profiles
  for update using (public.current_user_role() = 'admin');
create policy "Usuario actualiza su propio perfil (no rol)" on public.profiles
  for update using (id = auth.uid());

-- CATEGORIES (lectura para todos, escritura solo admin)
create policy "Todos ven categorías activas" on public.categories
  for select using (true);
create policy "Admin gestiona categorías" on public.categories
  for all using (public.current_user_role() = 'admin');

-- SUBCATEGORIES
create policy "Todos ven subcategorías" on public.subcategories
  for select using (true);
create policy "Admin gestiona subcategorías" on public.subcategories
  for all using (public.current_user_role() = 'admin');

-- TICKETS
create policy "Solicitante ve sus tickets" on public.tickets
  for select using (requester_id = auth.uid());
create policy "Analista/supervisor/admin ven todos" on public.tickets
  for select using (public.current_user_role() in ('analista','supervisor','admin'));
create policy "Cualquier usuario autenticado puede crear ticket" on public.tickets
  for insert with check (auth.uid() is not null);
create policy "Solicitante actualiza solo su ticket (título/desc/adjuntos)" on public.tickets
  for update using (requester_id = auth.uid() and status not in ('cerrado'));
create policy "Analista/supervisor/admin actualizan tickets" on public.tickets
  for update using (public.current_user_role() in ('analista','supervisor','admin'));
create policy "Admin puede eliminar tickets" on public.tickets
  for delete using (public.current_user_role() = 'admin');

-- COMMENTS
create policy "Solicitante ve comentarios no internos de sus tickets" on public.comments
  for select using (
    (select requester_id from public.tickets where id = ticket_id) = auth.uid()
    and is_internal = false
  );
create policy "Analista/supervisor/admin ven todos los comentarios" on public.comments
  for select using (public.current_user_role() in ('analista','supervisor','admin'));
create policy "Usuarios autenticados pueden comentar" on public.comments
  for insert with check (auth.uid() is not null);
create policy "Analista/supervisor puede poner comentario interno" on public.comments
  for insert with check (
    (is_internal = false) or
    (is_internal = true and public.current_user_role() in ('analista','supervisor','admin'))
  );

-- TICKET_HISTORY
create policy "Solicitante ve historial de sus tickets" on public.ticket_history
  for select using (
    (select requester_id from public.tickets where id = ticket_id) = auth.uid()
  );
create policy "Analista/supervisor/admin ven todo el historial" on public.ticket_history
  for select using (public.current_user_role() in ('analista','supervisor','admin'));

-- ATTACHMENTS
create policy "Solicitante ve adjuntos de sus tickets" on public.attachments
  for select using (
    (select requester_id from public.tickets where id = ticket_id) = auth.uid()
  );
create policy "Analista/supervisor/admin ven todos los adjuntos" on public.attachments
  for select using (public.current_user_role() in ('analista','supervisor','admin'));
create policy "Usuarios autenticados pueden subir adjuntos" on public.attachments
  for insert with check (auth.uid() is not null);

-- ============================================================
-- 11. STORAGE BUCKET para adjuntos
-- ============================================================
insert into storage.buckets (id, name, public)
values ('ticket-attachments', 'ticket-attachments', false)
on conflict (id) do nothing;

create policy "Usuarios autenticados pueden subir archivos"
  on storage.objects for insert
  with check (bucket_id = 'ticket-attachments' and auth.uid() is not null);

create policy "Usuarios ven sus propios archivos"
  on storage.objects for select
  using (bucket_id = 'ticket-attachments' and auth.uid() is not null);

-- ============================================================
-- 12. DATOS INICIALES — Categorías y Subcategorías
-- ============================================================
insert into public.categories (name, color, sla_hours) values
  ('Alta de Clientes',       '#2563EB', 40),
  ('Condiciones Comerciales','#7C3AED', 24),
  ('Carga de Promociones',   '#0D9488', 32),
  ('Material POP',           '#EA580C', 48),
  ('Reclamos',               '#DC2626', 16),
  ('Logística',              '#CA8A04', 24),
  ('Finanzas',               '#16A34A', 40),
  ('Marketing',              '#DB2777', 48),
  ('Trade Marketing',        '#9333EA', 48),
  ('Ecommerce',              '#0891B2', 24),
  ('Otros',                  '#64748B', 72);

-- Subcategorías de Alta de Clientes
with cat as (select id from public.categories where name = 'Alta de Clientes')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Apertura de cuenta','Alta distribuidor','Documentación CRM','Cambio de razón social']) as sub;

-- Subcategorías de Condiciones Comerciales
with cat as (select id from public.categories where name = 'Condiciones Comerciales')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Descuentos','Listas de precios','Bonificaciones','Convenios especiales']) as sub;

-- Subcategorías de Carga de Promociones
with cat as (select id from public.categories where name = 'Carga de Promociones')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Promociones activas','Combos','Precio especial canal','Vencimiento de promo']) as sub;

-- Subcategorías de Material POP
with cat as (select id from public.categories where name = 'Material POP')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Solicitud de material','Reposición','Diseño nuevo','Envío de material']) as sub;

-- Subcategorías de Reclamos
with cat as (select id from public.categories where name = 'Reclamos')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Producto defectuoso','Diferencia de precios','Entrega incorrecta','Reclamo distribuidor']) as sub;

-- Subcategorías de Logística
with cat as (select id from public.categories where name = 'Logística')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Estado de envío','Demora en entrega','Cambio de dirección','Devolución']) as sub;

-- Subcategorías de Finanzas
with cat as (select id from public.categories where name = 'Finanzas')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Factura pendiente','Nota de crédito','Retención','Estado de cuenta']) as sub;

-- Subcategorías de Marketing
with cat as (select id from public.categories where name = 'Marketing')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Assets digitales','Brief de campaña','Contenido RRSS','Aprobación de arte']) as sub;

-- Subcategorías de Trade Marketing
with cat as (select id from public.categories where name = 'Trade Marketing')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Exhibidores','Activaciones en punto de venta','Merchandising','Eventos']) as sub;

-- Subcategorías de Ecommerce
with cat as (select id from public.categories where name = 'Ecommerce')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Alta de producto web','Cambio de precio web','Stock online','Publicaciones Mercado Libre']) as sub;

-- Subcategorías de Otros
with cat as (select id from public.categories where name = 'Otros')
insert into public.subcategories (category_id, name) select cat.id, sub from cat,
  unnest(array['Consulta general','Derivación a área','Urgencia sin categoría']) as sub;

-- ============================================================
-- FIN DEL SCHEMA
-- Siguiente paso: crear tu usuario admin en Authentication > Users
-- y luego actualizar su rol con:
--   update public.profiles set role = 'admin' where email = 'tu@email.com';
-- ============================================================
