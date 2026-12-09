import { createClient } from './supabase/client';
import {
  resolveRange,
  type PageQuery,
  type PageResult,
} from './pagination';

/**
 * `record` 表当前实际字段（严格按库结构，库为空时逐列探测得出）：
 *   id / lanuch_at(timestamptz) / lanuch_time(uuid -> lanuch_time.id)
 *   food_id(uuid[]) / remark / created_at / updated_at
 *
 * 注意两点：
 * 1. 表里**没有** count 列（`select=count` 会被 PostgREST 当成聚合函数）；
 * 2. `food_id` 是数组，数组列无法建外键，所以菜品名只能单独查 `food` 再映射。
 */
export interface RecordRow {
  id: string;
  /** 就餐时间 */
  lanuch_at: string | null;
  /** 餐时，对应 lanuch_time 表的 id */
  lanuch_time: string | null;
  /** 这一餐吃的菜品，对应 food 表的 id 数组 */
  food_id: string[];
  remark: string | null;
  created_at?: string;
  updated_at?: string;
}

const COLUMNS = 'id, lanuch_at, lanuch_time, food_id, remark, created_at, updated_at';

const table = () => createClient().from('record');

const normalize = (row: Record<string, unknown>): RecordRow => {
  const foods = row.food_id;
  return {
    id: String(row.id),
    lanuch_at: (row.lanuch_at as string | null) ?? null,
    lanuch_time: (row.lanuch_time as string | null) ?? null,
    food_id: Array.isArray(foods) ? foods.map((item) => String(item)) : [],
    remark: (row.remark as string | null) ?? null,
    created_at: row.created_at as string | undefined,
    updated_at: row.updated_at as string | undefined,
  };
};

export interface RecordQuery extends PageQuery {
  /** 就餐时间下限（含），ISO 字符串 */
  from?: string | null;
  /** 就餐时间上限（含），ISO 字符串 */
  to?: string | null;
  /** 餐时 lanuch_time.id，不传表示全部 */
  lanuchTime?: string | null;
}

/** 就餐记录分页查询（只读），按就餐时间倒序 */
export async function listRecordRows(
  query: RecordQuery = {},
): Promise<PageResult<RecordRow>> {
  const { from, to } = resolveRange(query);

  let request = table().select(COLUMNS, { count: 'exact' });

  if (query.from) request = request.gte('lanuch_at', query.from);
  if (query.to) request = request.lte('lanuch_at', query.to);
  if (query.lanuchTime) request = request.eq('lanuch_time', query.lanuchTime);

  const { data, error, count } = await request
    .order('lanuch_at', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw new Error(`读取就餐记录失败：${error.message}`);
  return { rows: (data ?? []).map(normalize), total: count ?? 0 };
}

/** 餐时字典（lanuch_time 表），沿用录入顺序（早/中/晚/夜宵…） */
export async function listLanuchTimes(): Promise<
  { id: string; name: string }[]
> {
  const { data, error } = await createClient()
    .from('lanuch_time')
    .select('id, name')
    .order('created_at', { ascending: true });

  if (error) throw new Error(`读取餐时失败：${error.message}`);
  return (data ?? []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    name: String(row.name ?? ''),
  }));
}

/** 按 id 批量取菜品名，返回 id -> name */
export async function listFoodNames(
  ids: string[],
): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map();

  const { data, error } = await createClient()
    .from('food')
    .select('id, name')
    .in('id', unique);

  if (error) throw new Error(`读取菜品名称失败：${error.message}`);
  return new Map(
    (data ?? []).map((row: Record<string, unknown>) => [
      String(row.id),
      String(row.name ?? ''),
    ]),
  );
}
