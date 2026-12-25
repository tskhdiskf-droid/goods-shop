-- 굿즈샵 데이터베이스: 상품 표, 주문 표, 접근 규칙

-- 관리자인지 확인한다. role 은 서버(관리자 API)만 바꿀 수 있는 app_metadata 에 들어 있다.
create function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin', false)
$$;

-- 상품 -----------------------------------------------------------------
create table public.products (
  id          bigint generated always as identity primary key,
  name        text    not null unique,
  description text    not null default '',
  price       integer not null check (price > 0),
  emoji       text    not null default '🎁',
  color       text    not null default '#eeeeee',
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

alter table public.products enable row level security;

create policy "판매 중인 상품은 누구나 볼 수 있다"
  on public.products for select
  to anon, authenticated
  using (is_active);

-- 주문 -----------------------------------------------------------------
create table public.orders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users (id) on delete set null,
  user_email   text    not null,
  product_id   bigint references public.products (id) on delete set null,
  product_name text    not null,
  unit_price   integer not null check (unit_price > 0),
  quantity     integer not null check (quantity between 1 and 99),
  amount       integer not null check (amount = unit_price * quantity),
  status       text    not null default 'pending' check (status in ('pending', 'paid')),
  payment_key  text unique,
  method       text,
  receipt_url  text,
  created_at   timestamptz not null default now(),
  paid_at      timestamptz,
  check (status <> 'paid' or (payment_key is not null and paid_at is not null))
);

create index orders_user_id_idx on public.orders (user_id, paid_at desc);
create index orders_paid_at_idx on public.orders (paid_at desc) where status = 'paid';

alter table public.orders enable row level security;

create policy "본인 주문 또는 관리자만 볼 수 있다"
  on public.orders for select
  to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- 표 권한: 브라우저는 읽기만 가능. 주문 생성은 create_order, 결제 완료 처리는 서버만 한다.
revoke all on public.products, public.orders from anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.orders to authenticated;
grant select, insert, update, delete on public.products, public.orders to service_role;

-- 주문 만들기: 가격은 브라우저 말을 믿지 않고 상품 표에서 직접 읽는다.
create function public.create_order(p_product_id bigint, p_quantity integer)
returns table (id uuid, product_name text, quantity integer, amount integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email   text;
  v_product public.products%rowtype;
begin
  if v_user_id is null then
    raise exception '로그인이 필요합니다.';
  end if;

  if p_quantity is null or p_quantity not between 1 and 99 then
    raise exception '수량은 1개부터 99개까지 고를 수 있습니다.';
  end if;

  select u.email into v_email from auth.users u where u.id = v_user_id;
  if v_email is null then
    raise exception '회원 정보를 찾을 수 없습니다.';
  end if;

  select p.* into v_product
  from public.products p
  where p.id = p_product_id and p.is_active;
  if not found then
    raise exception '판매 중인 상품이 아닙니다.';
  end if;

  return query
  insert into public.orders as o
    (user_id, user_email, product_id, product_name, unit_price, quantity, amount)
  values
    (v_user_id, v_email, v_product.id, v_product.name, v_product.price,
     p_quantity, v_product.price * p_quantity)
  returning o.id, o.product_name, o.quantity, o.amount;
end;
$$;

revoke execute on function public.create_order(bigint, integer) from public, anon;
grant execute on function public.create_order(bigint, integer) to authenticated;

-- 예시 상품 ------------------------------------------------------------
insert into public.products (name, description, price, emoji, color, sort_order) values
  ('머그컵',   '매일 쓰기 좋은 330ml 도자기 컵',   12000, '☕', '#f6e3d0', 1),
  ('스티커',   '노트북과 다이어리에 붙이는 10장 세트', 3000, '✨', '#fdf0b8', 2),
  ('에코백',   '책과 노트북이 들어가는 튼튼한 면 가방', 15000, '👜', '#d9ead3', 3),
  ('키링',     '가방에 달기 좋은 아크릴 키링',        7000, '🔑', '#d6e6f5', 4),
  ('티셔츠',   '부드러운 면 100% 반팔 티셔츠',      22000, '👕', '#e5dcf3', 5),
  ('엽서',     '벽에 붙여도 예쁜 엽서 5장 세트',      5000, '💌', '#f9d9df', 6);
