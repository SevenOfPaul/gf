-- ============================================================
-- 一键授权：public 下「所有表」开放给匿名角色（内部管理后台场景）
-- 适用：Supabase SQL Editor
-- 特点：自动遍历，不用改表名；以后新建的表也会自动继承授权
-- ============================================================

-- 0) schema 使用权限
grant usage on schema public to anon;
grant usage on schema public to authenticated;

-- 1) 遍历 public 下所有普通表：开 RLS + 建 anon 全放行策略 + GRANT
do $$
declare
  t        record;
  pol_name text;
begin
  for t in
    select c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'          -- 普通表（不含视图/分区父表）
  loop
    -- 打开 RLS 开关
    execute format('alter table public.%I enable row level security', t.table_name);

    -- 建/重建 anon 全放行策略（策略名固定，避免重复堆积）
    pol_name := 'anon_all_' || left(t.table_name, 50);
    execute format('drop policy if exists %I on public.%I', pol_name, t.table_name);
    execute format(
      'create policy %I on public.%I for all to anon using (true) with check (true)',
      pol_name, t.table_name
    );

    -- 表级权限（缺这步一定报 permission denied）
    execute format(
      'grant select, insert, update, delete on public.%I to anon',
      t.table_name
    );
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated',
      t.table_name
    );

    raise notice '已授权表：%', t.table_name;
  end loop;

  -- 自增序列（若有 serial / identity 列，需要序列权限才能插入）
  for t in
    select c.relname as seq_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'S'
  loop
    execute format('grant usage, select on sequence public.%I to anon', t.seq_name);
    execute format('grant usage, select on sequence public.%I to authenticated', t.seq_name);
  end loop;
end $$;

-- 2) 以后新建的表 / 序列自动继承同样的授权
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon;
alter default privileges in schema public
  grant usage, select on sequences to anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;

-- 3) 刷新 PostgREST 的 schema 缓存（新增表/改权限后必须做）
notify pgrst, 'reload schema';

-- ============================================================
-- 验证：执行后应列出 public 下每张表，且 policy_count >= 1
-- ============================================================
select
  c.relname                                              as table_name,
  c.relrowsecurity                                       as rls_enabled,
  (select count(*) from pg_policies p
     where p.schemaname = 'public' and p.tablename = c.relname) as policy_count,
  has_table_privilege('anon', format('public.%I', c.relname), 'SELECT')  as anon_can_select,
  has_table_privilege('anon', format('public.%I', c.relname), 'INSERT')  as anon_can_insert,
  has_table_privilege('anon', format('public.%I', c.relname), 'UPDATE')  as anon_can_update,
  has_table_privilege('anon', format('public.%I', c.relname), 'DELETE')  as anon_can_delete
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;
