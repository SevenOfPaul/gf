import { createClient } from './supabase/client';

/**
 * 图片方案：文件存 Supabase Storage（bucket `pic`，public），
 * `pic` 表只存对象路径 `path`。
 *
 * pic 表结构：id / path / data(bytea, 历史遗留) / length(历史遗留) / created_at / updated_at
 * 新建图片只写 path，data/length 不再写入。
 */

const BUCKET = 'pic';

const table = () => createClient().from('pic');
const storage = () => createClient().storage.from(BUCKET);

/**
 * 压缩：长边不超过 maxSize，统一转 JPEG（透明区域填白底）。
 * 体积控制在 100~180KB，避免列表加载过慢。
 */
const compressImage = async (file: File, maxSize = 800): Promise<Blob> => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('浏览器不支持图片处理');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.85),
  );
  if (!blob) throw new Error('图片压缩失败');
  return blob;
};

/** 上传一张图片，返回 pic 表记录 id */
export async function uploadPic(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择图片文件');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('图片不能超过 10MB');
  }

  const blob = await compressImage(file);
  const path = `${crypto.randomUUID()}.jpg`;

  const { error: uploadError } = await storage().upload(path, blob, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  });
  if (uploadError) {
    const message = uploadError.message ?? '';
    if (/bucket not found/i.test(message)) {
      throw new Error(
        '图片存储桶 pic 还没创建：请在 Supabase SQL Editor 执行 supabase-pic-storage.sql',
      );
    }
    if (/row-level security|violates row-level|permission/i.test(message)) {
      throw new Error(
        `没有图片读写权限：请执行 supabase-pic-storage.sql 里的 storage 策略（${message}）`,
      );
    }
    throw new Error(`上传图片失败：${message}`);
  }

  const { data, error } = await table().insert({ path }).select('id').single();

  if (error) {
    // 入库失败则回滚已上传的文件，避免产生孤儿文件
    await storage().remove([path]);
    throw new Error(`保存图片记录失败：${error.message}`);
  }

  return String(data.id);
}

/** 批量取图片地址：pic id -> 公开 URL */
export async function getPicUrls(ids: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return result;

  const { data, error } = await table().select('id, path').in('id', unique);
  if (error) {
    // 图片拉取失败不应阻塞列表渲染
    console.warn('读取图片失败：', error.message);
    return result;
  }

  const store = storage();
  (data ?? []).forEach((row) => {
    const path = row.path as string | null;
    if (!path) return;
    const { data: pub } = store.getPublicUrl(path);
    if (pub?.publicUrl) result.set(String(row.id), pub.publicUrl);
  });

  return result;
}

/** 删除图片记录，同时删除 Storage 里的文件 */
export async function deletePic(id: string): Promise<void> {
  const { data: row } = await table().select('path').eq('id', id).maybeSingle();

  const { error } = await table().delete().eq('id', id);
  if (error) throw new Error(`删除图片失败：${error.message}`);

  const path = (row?.path as string | null) ?? null;
  if (path) await storage().remove([path]);
}
