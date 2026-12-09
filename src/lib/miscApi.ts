import { createClient } from './supabase/client';

/** 杂项管理涉及的数据表 */
export type MiscTable = 'type' | 'unit' | 'lanuch_time';

/** 数据库实际结构：id / name / created_at / updated_at */
export interface MiscRecord {
  id: string;
  name: string;
  created_at?: string;
  updated_at?: string;
}

export type MiscRecordInput = Pick<MiscRecord, 'name'>;

const tableOf = (table: MiscTable) => createClient().from(table);

const normalize = (row: Record<string, unknown>): MiscRecord => ({
  id: String(row.id),
  name: String(row.name ?? ''),
  created_at: row.created_at as string | undefined,
  updated_at: row.updated_at as string | undefined,
});

export async function listRecords(table: MiscTable): Promise<MiscRecord[]> {
  const { data, error } = await tableOf(table)
    .select('*')
    .order('name', { ascending: true });

  if (error) throw new Error(`读取 ${table} 失败：${error.message}`);
  return (data ?? []).map(normalize);
}

export async function createRecord(
  table: MiscTable,
  input: MiscRecordInput,
): Promise<MiscRecord> {
  const { data, error } = await tableOf(table).insert(input).select().single();

  if (error) throw new Error(`新增失败：${error.message}`);
  return normalize(data);
}

export async function updateRecord(
  table: MiscTable,
  id: string,
  input: MiscRecordInput,
): Promise<MiscRecord> {
  const { data, error } = await tableOf(table)
    .update({ name: input.name, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(`保存失败：${error.message}`);
  return normalize(data);
}

export async function deleteRecord(
  table: MiscTable,
  id: string,
): Promise<void> {
  const { error } = await tableOf(table).delete().eq('id', id);
  if (error) throw new Error(`删除失败：${error.message}`);
}

/** 同一表内名称不可重复，编辑时排除自身 */
export async function isDuplicateName(
  table: MiscTable,
  name: string,
  excludeId?: string,
): Promise<boolean> {
  let query = tableOf(table).select('id').ilike('name', name.trim());
  if (excludeId) query = query.neq('id', excludeId);
  const { data, error } = await query.limit(1);

  if (error) throw new Error(`校验失败：${error.message}`);
  return (data?.length ?? 0) > 0;
}
