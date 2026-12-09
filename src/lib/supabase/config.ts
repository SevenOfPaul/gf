/**
 * Supabase 公共配置（客户端可安全使用）。
 *
 * publishable key 本身就是设计给浏览器端使用的公开 key，不含管理员权限，
 * 因此可直接内联，避免依赖 process.env 造成浏览器端 `process is not defined`。
 * 切换环境时只需修改这里。
 */
export const SUPABASE_URL = 'https://umbwdizqqgtawuwsruza.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable__5oOSCxQontFC_c8hSnghw_W1zTEVna';
