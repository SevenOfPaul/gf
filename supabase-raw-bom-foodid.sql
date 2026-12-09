-- ============================================================
-- raw_bom 改为 food 的明细表（真 1:N）+ size 改为 int8 用量
-- 执行位置：Supabase 后台 -> SQL Editor -> Run
-- 说明：只加字段/改类型，不删除任何现有列
-- ============================================================

-- 1) raw_bom 增加 food_id，指向 food.id
alter table public.raw_bom add column if not exists food_id uuid;

-- 外键（drop + add 保证可重复执行）
alter table public.raw_bom drop constraint if exists raw_bom_food_id_fkey;
alter table public.raw_bom
  add constraint raw_bom_food_id_fkey
  foreign key (food_id) references public.food (id) on delete cascade;

-- 明细查询走这个索引
create index if not exists raw_bom_food_id_idx on public.raw_bom (food_id);

-- 2) size：uuid -> bigint（作为用量）
--    表当前为空，using null 不会丢数据；若已有数据请先确认
alter table public.raw_bom
  alter column size type bigint using null::bigint;

-- 3) 授权（之前已授权则无副作用）
grant usage on schema public to anon;
grant select, insert, update, delete on public.raw_bom to anon;
grant select, insert, update, delete on public.raw to anon;

-- 4) 刷新 PostgREST schema 缓存
notify pgrst, 'reload schema';

-- 5) 验证：字段类型 + 外键
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'raw_bom'
order by ordinal_position;
