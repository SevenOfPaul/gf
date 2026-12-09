-- ============================================================
-- raw / raw_bom 主子表：开放匿名读写权限
-- 执行位置：Supabase 后台 -> SQL Editor -> Run
-- ============================================================

-- 1) 开启 RLS（已开启则无副作用）
alter table public.raw enable row level security;
alter table public.raw_bom enable row level security;

-- 2) 放行匿名角色
drop policy if exists anon_all_raw on public.raw;
create policy anon_all_raw on public.raw
  for all to anon using (true) with check (true);

drop policy if exists anon_all_raw_bom on public.raw_bom;
create policy anon_all_raw_bom on public.raw_bom
  for all to anon using (true) with check (true);

-- 3) 表级授权
grant usage on schema public to anon;
grant select, insert, update, delete on public.raw to anon;
grant select, insert, update, delete on public.raw_bom to anon;

-- 4) 刷新 PostgREST schema 缓存
notify pgrst, 'reload schema';

-- 5) 验证 + 顺便把字段结构打出来（方便我建 UI）
select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in ('raw', 'raw_bom')
order by table_name, ordinal_position;

-- 6) 验证外键关系（主子表靠这个连）
select
  tc.table_name      as child_table,
  kcu.column_name    as child_column,
  ccu.table_name     as parent_table,
  ccu.column_name    as parent_column
from information_schema.table_constraints tc
join information_schema.key_column_usage kcu
  on tc.constraint_name = kcu.constraint_name
 and tc.table_schema = kcu.table_schema
join information_schema.constraint_column_usage ccu
  on ccu.constraint_name = tc.constraint_name
 and ccu.table_schema = tc.table_schema
where tc.constraint_type = 'FOREIGN KEY'
  and tc.table_schema = 'public'
  and tc.table_name in ('raw', 'raw_bom');
