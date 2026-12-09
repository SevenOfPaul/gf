-- ============================================================
-- 杂项管理数据源初始化 SQL
-- 执行位置：Supabase 后台 -> SQL Editor
-- 项目：umbwdizqqgtawuwsruza.supabase.co
-- ============================================================

-- 1) 菜品分类表（对齐现有单数命名风格 unit / food，结构与实际表一致）
create table if not exists public.type (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) 为三张表开启 RLS 并放行匿名角色（内部管理后台场景）
--    如果希望收紧权限，可改为仅认证用户：把 anon 换成 authenticated
alter table public.type enable row level security;
alter table public.unit     enable row level security;
alter table public.food     enable row level security;

drop policy if exists "anon_all_type" on public.type;
create policy "anon_all_type"
  on public.type for all to anon
  using (true) with check (true);

drop policy if exists "anon_all_unit" on public.unit;
create policy "anon_all_unit"
  on public.unit for all to anon
  using (true) with check (true);

drop policy if exists "anon_all_food" on public.food;
create policy "anon_all_food"
  on public.food for all to anon
  using (true) with check (true);

-- 3) 表级授权（缺这步会报 permission denied for table）
grant select, insert, update, delete on public.type to anon;
grant select, insert, update, delete on public.unit     to anon;
grant select, insert, update, delete on public.food     to anon;

-- 4) 刷新 PostgREST schema cache（新表建完后需要，否则仍报表不存在）
notify pgrst, 'reload schema';
