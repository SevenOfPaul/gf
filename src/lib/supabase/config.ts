/**
 * Supabase 公共配置（客户端可安全使用）。
 *
 * publishable key 本身就是设计给浏览器端使用的公开 key，不含管理员权限。
 * Next.js 会在构建期把 `NEXT_PUBLIC_*` 静态内联进产物，
 * 因此这里既可以走 .env 覆盖，也能在缺少环境变量时回落到内置值。
 */
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  'https://umbwdizqqgtawuwsruza.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  'sb_publishable__5oOSCxQontFC_c8hSnghw_W1zTEVna';
