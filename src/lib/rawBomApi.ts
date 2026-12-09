import { createClient } from './supabase/client';

/** 原料主表 raw：id / name / pic / created_at / updated_at */
export interface RawRecord {
  id: string;
  name: string;
}

/** 菜品原料明细 raw_bom：food_id 指回 food.id */
export interface RawBomRecord {
  id: string;
  food_id: string | null;
  raw: string | null;
  unit: string | null;
  /** 用量（size 已改为 int8） */
  size: number | null;
  /** 是否准备完成 */
  is_over: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface RawBomInput {
  food_id: string;
  raw: string | null;
  unit: string | null;
  size: number | null;
  is_over: boolean;
}

const BOM_COLUMNS =
  'id, food_id, raw, unit, size, is_over, created_at, updated_at';

const table = () => createClient().from('raw_bom');

const normalize = (row: Record<string, unknown>): RawBomRecord => ({
  id: String(row.id),
  food_id: (row.food_id as string | null) ?? null,
  raw: (row.raw as string | null) ?? null,
  unit: (row.unit as string | null) ?? null,
  size: row.size === null || row.size === undefined ? null : Number(row.size),
  is_over: Boolean(row.is_over),
  created_at: row.created_at as string | undefined,
  updated_at: row.updated_at as string | undefined,
});

/** 原料列表（下拉选项来源） */
export async function listRaws(): Promise<RawRecord[]> {
  const { data, error } = await createClient()
    .from('raw')
    .select('id, name')
    .order('name', { ascending: true });

  if (error) throw new Error(`读取原料失败：${error.message}`);
  return (data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ''),
  }));
}

/** 直接新建一条原料（raw 表只有 name 必填） */
export async function createRaw(name: string): Promise<RawRecord> {
  const { data, error } = await createClient()
    .from('raw')
    .insert({ name: name.trim() })
    .select('id, name')
    .single();

  if (error) throw new Error(`新建原料失败：${error.message}`);
  return { id: String(data.id), name: String(data.name ?? '') };
}

/** 原料名称是否已存在 */
export async function isDuplicateRawName(name: string): Promise<boolean> {
  const { data, error } = await createClient()
    .from('raw')
    .select('id')
    .ilike('name', name.trim())
    .limit(1);

  if (error) throw new Error(`校验失败：${error.message}`);
  return (data?.length ?? 0) > 0;
}

/** 某个菜品下的全部原料明细 */
export async function listBomByFood(foodId: string): Promise<RawBomRecord[]> {
  const { data, error } = await table()
    .select(BOM_COLUMNS)
    .eq('food_id', foodId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(`读取原料明细失败：${error.message}`);
  return (data ?? []).map(normalize);
}

export async function createBom(input: RawBomInput): Promise<RawBomRecord> {
  const { data, error } = await table()
    .insert({
      food_id: input.food_id,
      raw: input.raw,
      unit: input.unit,
      size: input.size,
      is_over: input.is_over,
    })
    .select()
    .single();

  if (error) throw new Error(`新增原料失败：${error.message}`);
  return normalize(data);
}

export async function updateBom(
  id: string,
  input: RawBomInput,
): Promise<RawBomRecord> {
  const { data, error } = await table()
    .update({
      raw: input.raw,
      unit: input.unit,
      size: input.size,
      is_over: input.is_over,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(`保存失败：${error.message}`);
  return normalize(data);
}

export async function deleteBom(id: string): Promise<void> {
  const { error } = await table().delete().eq('id', id);
  if (error) throw new Error(`删除失败：${error.message}`);
}
