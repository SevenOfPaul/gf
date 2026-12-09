import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';

/**
 * 浏览器端 Supabase 客户端。
 *
 * 配置来自 config.ts（构建期常量），不依赖 process.env，
 * 因此在 dev / build 下都不会出现 `process is not defined`。
 */
export const createClient = () =>
  createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
