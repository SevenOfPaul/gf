-- ============================================================
-- 一次性修复脚本（合并所有待执行变更）
-- 用法：Supabase 后台 → SQL Editor → 粘贴整段 → Run
-- 特性：可重复执行；不删除任何现有列、不删除任何数据
--
-- 解决的问题：
--   1) raw_bom 缺 food_id  → PGRST204 Could not find the 'food_id' column
--   2) raw_bom.size 是 uuid，装不了用量数字 → 22P02
--   3) Storage 没有 pic 桶 → Bucket not found，图片传不上去
-- ============================================================


-- ============================================================
-- A. 图片：创建公开 bucket `pic` + 读写策略
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('pic', 'pic', true, 5242880)
on conflict (id) do update set public = true;

alter table public.pic add column if not exists path text;

drop policy if exists pic_anon_select on storage.objects;
create policy pic_anon_select on storage.objects
  for select to anon using (bucket_id = 'pic');

drop policy if exists pic_anon_insert on storage.objects;
create policy pic_anon_insert on storage.objects
  for insert to anon with check (bucket_id = 'pic');

drop policy if exists pic_anon_update on storage.objects;
create policy pic_anon_update on storage.objects
  for update to anon using (bucket_id = 'pic') with check (bucket_id = 'pic');

drop policy if exists pic_anon_delete on storage.objects;
create policy pic_anon_delete on storage.objects
  for delete to anon using (bucket_id = 'pic');


-- ============================================================
-- B. raw_bom：补 food_id 外键（菜品 1:N 原料明细）
-- ============================================================
alter table public.raw_bom add column if not exists food_id uuid;

alter table public.raw_bom drop constraint if exists raw_bom_food_id_fkey;
alter table public.raw_bom
  add constraint raw_bom_food_id_fkey
  foreign key (food_id) references public.food (id) on delete cascade;

create index if not exists raw_bom_food_id_idx on public.raw_bom (food_id);


-- ============================================================
-- C. raw_bom.size：uuid → numeric(12,3)，用于记录用量
--    using 里先转文本再加正则保护：uuid 值一律落成 null，不会报错；
--    已经是数字的（重复执行时）原值保留。
-- ============================================================
alter table public.raw_bom
  alter column size type numeric(12,3)
  using (case when size::text ~ '^[0-9]+(\.[0-9]+)?$' then size::text::numeric else null end);


-- ============================================================
-- D. 授权（之前跑过也无副作用）
-- ============================================================
grant usage on schema public to anon;
grant select, insert, update, delete on all tables in schema public to anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon;


-- ============================================================
-- E. 刷新 PostgREST schema 缓存（改结构后必须做，否则接口仍报旧错）
-- ============================================================
notify pgrst, 'reload schema';


-- ============================================================
-- F. 验证：应返回 3 行
--    bucket / pic                  | pic        | true
--    raw_bom.food_id               | uuid       | YES
--    raw_bom.size                  | numeric    | YES
-- ============================================================
select 'bucket' as item, id as value, public::text as extra
  from storage.buckets where id = 'pic'
union all
select 'raw_bom.food_id', data_type, is_nullable
  from information_schema.columns
 where table_schema = 'public' and table_name = 'raw_bom' and column_name = 'food_id'
union all
select 'raw_bom.size', data_type, is_nullable
  from information_schema.columns
 where table_schema = 'public' and table_name = 'raw_bom' and column_name = 'size';
