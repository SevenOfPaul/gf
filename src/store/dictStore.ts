'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  createRecord,
  deleteRecord,
  listRecords,
  updateRecord,
  type MiscTable,
} from '../lib/miscApi';
import { listLanuchTimes } from '../lib/recordApi';

/** 字典项：只保留 UI 需要的字段 */
export interface DictItem {
  id: string;
  name: string;
}

/** 字典种类，与数据库表名一致：type=菜品分类，unit=原料单位 */
export type DictKind = MiscTable;

interface DictState {
  /** 菜品分类缓存 */
  types: DictItem[];
  /** 原料单位缓存 */
  units: DictItem[];
  /** 餐时缓存（lanuch_time 表），保持录入顺序，不按名称排序 */
  lanuchTimes: DictItem[];
  /** 为 true 时表示正在和远端同步 */
  syncing: boolean;
  /** 上次成功同步的时间戳（毫秒） */
  lastSyncAt: number | null;
  /** 缓存超过半小时就自动重新拉取，否则直接用本地缓存 */
  ensureLoaded: () => Promise<void>;
  /** 强制重新拉取（「立即同步」按钮） */
  refresh: () => Promise<void>;
  /** 开启每半小时自动拉取，返回停止函数 */
  startAutoSync: () => () => void;
  createItem: (kind: DictKind, name: string) => Promise<DictItem>;
  renameItem: (kind: DictKind, id: string, name: string) => Promise<void>;
  removeItem: (kind: DictKind, id: string) => Promise<void>;
}

/** 自动拉取间隔：30 分钟 */
export const DICT_SYNC_INTERVAL = 30 * 60 * 1000;

/** 正在进行的同步，避免定时器和页面同时触发重复请求 */
let inflight: Promise<void> | null = null;

const sortByName = (items: DictItem[]) =>
  [...items].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));

const toItems = (rows: { id: string; name: string }[]): DictItem[] =>
  sortByName(rows.map((row) => ({ id: row.id, name: row.name })));

/**
 * 菜品分类 / 原料单位本地缓存。
 * 直接使用 zustand 官方 persist 落 localStorage，页面读 store 即可，不再逐页请求。
 */
export const useDictStore = create<DictState>()(
  persist(
    (set, get) => ({
      types: [],
      units: [],
      lanuchTimes: [],
      syncing: false,
      lastSyncAt: null,

      refresh: async () => {
        if (inflight) return inflight;

        set({ syncing: true });
        inflight = (async () => {
          try {
            // 三张字典表互不依赖，用 allSettled：某一张没权限也不会拖垮其它两张
            const results = await Promise.allSettled([
              listRecords('type'),
              listRecords('unit'),
              listLanuchTimes(),
            ]);
            const [typeRes, unitRes, ltRes] = results;
            const failed = results.filter(
              (item) => item.status === 'rejected',
            ).length;
            if (failed === results.length) {
              const reason = (typeRes as PromiseRejectedResult).reason;
              throw reason instanceof Error
                ? reason
                : new Error('字典同步失败');
            }

            set((state) => ({
              types:
                typeRes.status === 'fulfilled'
                  ? toItems(typeRes.value)
                  : state.types,
              units:
                unitRes.status === 'fulfilled'
                  ? toItems(unitRes.value)
                  : state.units,
              // 餐时保留数据库顺序（早饭→中饭→晚饭→夜宵），不排序
              lanuchTimes:
                ltRes.status === 'fulfilled'
                  ? ltRes.value.map((item) => ({
                      id: item.id,
                      name: item.name,
                    }))
                  : state.lanuchTimes,
              syncing: false,
              lastSyncAt: Date.now(),
            }));
          } catch (error) {
            set({ syncing: false });
            throw error;
          } finally {
            inflight = null;
          }
        })();

        return inflight;
      },

      ensureLoaded: async () => {
        const last = get().lastSyncAt;
        const expired = !last || Date.now() - last >= DICT_SYNC_INTERVAL;
        // 缓存里缺少某一类字典（比如早期版本只存了分类/单位）时也强制拉一次
        const missing =
          get().types.length === 0 ||
          get().units.length === 0 ||
          get().lanuchTimes.length === 0;
        if (!(expired || missing) || get().syncing) return;

        try {
          await get().refresh();
        } catch (error) {
          // 本地有缓存时静默降级，不打断页面
          const cached =
            get().types.length > 0 ||
            get().units.length > 0 ||
            get().lanuchTimes.length > 0;
          if (!cached) throw error;
        }
      },

      startAutoSync: () => {
        // 上次异常退出可能留下 syncing=true，这里复位
        if (get().syncing && !inflight) set({ syncing: false });

        const timer = setInterval(() => {
          void get()
            .refresh()
            .catch(() => undefined);
        }, DICT_SYNC_INTERVAL);

        return () => clearInterval(timer);
      },

      createItem: async (kind, name) => {
        const created = await createRecord(kind, { name: name.trim() });
        const item: DictItem = { id: created.id, name: created.name };
        set((state) => {
          if (kind === 'lanuch_time') {
            // 餐时按录入顺序追加，不按名称排序（早/中/晚/夜宵是人为顺序）
            return { lanuchTimes: [...state.lanuchTimes, item] };
          }
          return kind === 'type'
            ? { types: sortByName([...state.types, item]) }
            : { units: sortByName([...state.units, item]) };
        });
        return item;
      },

      renameItem: async (kind, id, name) => {
        const updated = await updateRecord(kind, id, { name: name.trim() });
        const rename = (items: DictItem[]) =>
          items.map((item) =>
            item.id === id ? { ...item, name: updated.name } : item,
          );
        set((state) => {
          if (kind === 'lanuch_time') {
            return { lanuchTimes: rename(state.lanuchTimes) };
          }
          return kind === 'type'
            ? { types: sortByName(rename(state.types)) }
            : { units: sortByName(rename(state.units)) };
        });
      },

      removeItem: async (kind, id) => {
        await deleteRecord(kind, id);
        const drop = (items: DictItem[]) =>
          items.filter((item) => item.id !== id);
        set((state) => {
          if (kind === 'lanuch_time') {
            return { lanuchTimes: drop(state.lanuchTimes) };
          }
          return kind === 'type'
            ? { types: drop(state.types) }
            : { units: drop(state.units) };
        });
      },
    }),
    {
      // 只持久化状态数据，函数会被 JSON 序列化自然忽略
      name: 'gf-dict',
    },
  ),
);
