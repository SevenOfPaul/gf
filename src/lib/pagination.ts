/** 分页查询入参 */
export interface PageQuery {
  /** 页码，从 1 开始 */
  page?: number;
  pageSize?: number;
  /** 关键字（服务端模糊匹配） */
  search?: string;
}

/** 分页查询结果 */
export interface PageResult<T> {
  rows: T[];
  /** 满足条件的总条数（不受分页限制） */
  total: number;
}

export const DEFAULT_PAGE_SIZE = 10;

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

/** 把页码/每页条数纠正到合法范围，并算出 Supabase range 的起止下标 */
export const resolveRange = ({ page, pageSize }: PageQuery) => {
  const safePage = Math.max(1, Math.floor(page ?? 1));
  const safeSize = Math.max(1, Math.floor(pageSize ?? DEFAULT_PAGE_SIZE));
  const from = (safePage - 1) * safeSize;
  return { page: safePage, pageSize: safeSize, from, to: from + safeSize - 1 };
};

/**
 * 关键字进 PostgREST 过滤器前必须清洗：
 * `,` `(` `)` 是 or 表达式的分隔符，`*` `%` 是 like 通配符，`\` 和引号会破坏语法。
 */
export const sanitizeKeyword = (value?: string) =>
  (value ?? '')
    .trim()
    .replace(/[,()*%\\"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
