import { createClient } from './supabase/client';
import {
  resolveRange,
  sanitizeKeyword,
  type PageQuery,
  type PageResult,
} from './pagination';

/**
 * `food` 表当前实际字段（严格按库结构，未做任何假设）：
 *   id / name / remark / type(uuid -> type.id) / pic(uuid -> pic.id) / created_at / updated_at
 */
export interface FoodRecord {
  id: string;
  name: string;
  remark: string | null;
  /** 菜品分类，对应 type 表的 id */
  type: string | null;
  /** 菜品图片，对应 pic 表的 id */
  pic: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface FoodInput {
  name: string;
  remark: string;
  type: string | null;
  pic: string | null;
}

const FOOD_COLUMNS = 'id, name, remark, type, pic, created_at, updated_at';

const table = () => createClient().from('food');

const normalize = (row: Record<string, unknown>): FoodRecord => ({
  id: String(row.id),
  name: String(row.name ?? ''),
  remark: (row.remark as string | null) ?? null,
  type: (row.type as string | null) ?? null,
  pic: (row.pic as string | null) ?? null,
  created_at: row.created_at as string | undefined,
  updated_at: row.updated_at as string | undefined,
});

export interface FoodQuery extends PageQuery {
  /** 分类 id，不传表示全部 */
  type?: string | null;
}

export async function listFoods(
  query: FoodQuery = {},
): Promise<PageResult<FoodRecord>> {
  const { from, to } = resolveRange(query);
  const keyword = sanitizeKeyword(query.search);

  let request = table()
    .select(FOOD_COLUMNS, { count: 'exact' })
    .order('created_at', { ascending: false });

  // 名称或备注命中即可，交给 PostgREST 在数据库侧过滤，分页才不会错位
  if (keyword) {
    request = request.or(
      `name.ilike.*${keyword}*,remark.ilike.*${keyword}*`,
    );
  }
  if (query.type) {
    request = request.eq('type', query.type);
  }

  const { data, error, count } = await request.range(from, to);

  if (error) throw new Error(`读取菜品失败：${error.message}`);
  return { rows: (data ?? []).map(normalize), total: count ?? 0 };
}

/**
 * 每个分类下有多少道菜品（分类页展示用）。
 * 只取 type 一列，一次请求拿全，避免 N 次 count。
 */
export async function countFoodsByType(): Promise<Map<string, number>> {
  const { data, error } = await table().select('type').not('type', 'is', null);

  if (error) throw new Error(`统计分类菜品数失败：${error.message}`);

  const counter = new Map<string, number>();
  (data ?? []).forEach((row) => {
    const id = row.type as string | null;
    if (id) counter.set(id, (counter.get(id) ?? 0) + 1);
  });
  return counter;
}

export async function createFood(input: FoodInput): Promise<FoodRecord> {
  const { data, error } = await table()
    .insert({
      name: input.name,
      remark: input.remark || null,
      type: input.type || null,
      pic: input.pic,
    })
    .select()
    .single();

  if (error) throw new Error(`新增失败：${error.message}`);
  return normalize(data);
}

export async function updateFood(
  id: string,
  input: FoodInput,
): Promise<FoodRecord> {
  const { data, error } = await table()
    .update({
      name: input.name,
      remark: input.remark || null,
      type: input.type || null,
      pic: input.pic,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(`保存失败：${error.message}`);
  return normalize(data);
}

export async function deleteFood(id: string): Promise<void> {
  const { error } = await table().delete().eq('id', id);
  if (error) throw new Error(`删除失败：${error.message}`);
}

/** 菜品名称不可重复，编辑时排除自身 */
export async function isDuplicateFoodName(
  name: string,
  excludeId?: string,
): Promise<boolean> {
  let query = table().select('id').ilike('name', name.trim());
  if (excludeId) query = query.neq('id', excludeId);
  const { data, error } = await query.limit(1);

  if (error) throw new Error(`校验失败：${error.message}`);
  return (data?.length ?? 0) > 0;
}
