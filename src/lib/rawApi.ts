import { createClient } from './supabase/client';
import {
  resolveRange,
  sanitizeKeyword,
  type PageQuery,
  type PageResult,
} from './pagination';

/**
 * 原料主表 raw 的实际字段：
 * id / name / pic / created_at / updated_at
 *
 * 注意：pic 是 uuid 类型（外键指向图片表 pic），
 * 该表当前匿名角色没有读取权限，所以 UI 里只做只读展示，不提供编辑。
 */
export interface RawRow {
  id: string;
  name: string;
  pic: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface RawInput {
  name: string;
  /** pic 表记录 id */
  pic: string | null;
}

const COLUMNS = 'id, name, pic, created_at, updated_at';

const table = () => createClient().from('raw');

const normalize = (row: Record<string, unknown>): RawRow => ({
  id: String(row.id),
  name: String(row.name ?? ''),
  pic: (row.pic as string | null) ?? null,
  created_at: row.created_at as string | undefined,
  updated_at: row.updated_at as string | undefined,
});

/** 原料列表（按名称升序分页，支持关键字搜索） */
export async function listRawRows(
  query: PageQuery = {},
): Promise<PageResult<RawRow>> {
  const { from, to } = resolveRange(query);
  const keyword = sanitizeKeyword(query.search);

  let request = table()
    .select(COLUMNS, { count: 'exact' })
    .order('name', { ascending: true });

  if (keyword) request = request.ilike('name', `%${keyword}%`);

  const { data, error, count } = await request.range(from, to);

  if (error) throw new Error(`读取原料失败：${error.message}`);
  return { rows: (data ?? []).map(normalize), total: count ?? 0 };
}

/** 原料名称是否重复（excludeId 用于编辑时排除自身） */
export async function isDuplicateRaw(
  name: string,
  excludeId?: string,
): Promise<boolean> {
  const { data, error } = await table()
    .select('id')
    .ilike('name', name.trim())
    .limit(5);

  if (error) throw new Error(`校验原料名称失败：${error.message}`);
  return (data ?? []).some((row) => String(row.id) !== excludeId);
}

export async function createRawRow(input: RawInput): Promise<RawRow> {
  const { data, error } = await table()
    .insert({ name: input.name.trim(), pic: input.pic })
    .select(COLUMNS)
    .single();

  if (error) throw new Error(`新增原料失败：${error.message}`);
  return normalize(data);
}

export async function updateRawRow(
  id: string,
  input: RawInput,
): Promise<RawRow> {
  const { data, error } = await table()
    .update({
      name: input.name.trim(),
      pic: input.pic,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(COLUMNS)
    .single();

  if (error) throw new Error(`保存原料失败：${error.message}`);
  return normalize(data);
}

export async function deleteRawRow(id: string): Promise<void> {
  const { error } = await table().delete().eq('id', id);
  if (error) throw new Error(`删除原料失败：${error.message}`);
}

/**
 * 该原料被多少条菜品原料明细引用（raw_bom.raw → raw.id）。
 * 查询失败不阻塞主流程，返回 null 表示无法统计。
 */
export async function countRawUsage(rawId: string): Promise<number | null> {
  const { count, error } = await createClient()
    .from('raw_bom')
    .select('id', { count: 'exact', head: true })
    .eq('raw', rawId);

  if (error) return null;
  return count ?? 0;
}
