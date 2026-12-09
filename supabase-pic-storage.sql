-- ============================================================
-- 图片改为 Supabase Storage 存储
-- 用法：Supabase 后台 → SQL Editor → 整段执行
-- ============================================================

-- 1) 建一个公开的图片 bucket（重复执行安全）
insert into storage.buckets (id, name, public)
values ('pic', 'pic', true)
on conflict (id) do update set public = true;

-- 2) pic 表增加 path 字段，存 Storage 对象路径（如 550e8400-....jpg）
--    原有 data(bytea) / length 字段保留但不再写入，留作历史数据
alter table public.pic add column if not exists path text;

-- 3) Storage 对象的访问策略：允许匿名角色对 pic bucket 读写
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

-- 4) 刷新 PostgREST 缓存（新增字段后必须做）
notify pgrst, 'reload schema';

-- ============================================================
-- 验证：应返回 1 行，public = true
-- ============================================================
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'pic';
