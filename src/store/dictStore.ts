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
      syncing: false,
      lastSyncAt: null,

      refresh: async () => {
        if (inflight) return inflight;

        set({ syncing: true });
        inflight = (async () => {
          try {
            const [types, units] = await Promise.all([
              listRecords('type'),
              listRecords('unit'),
            ]);
            set({
              types: toItems(types),
              units: toItems(units),
              syncing: false,
              lastSyncAt: Date.now(),
            });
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
        const stale = !last || Date.now() - last >= DICT_SYNC_INTERVAL;
        if (!stale || get().syncing) return;

        try {
          await get().refresh();
        } catch (error) {
          // 本地有缓存时静默降级，不打断页面
          if (get().types.length === 0 && get().units.length === 0) throw error;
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
        set((state) =>
          kind === 'type'
            ? { types: sortByName([...state.types, item]) }
            : { units: sortByName([...state.units, item]) },
        );
        return item;
      },

      renameItem: async (kind, id, name) => {
        const updated = await updateRecord(kind, id, { name: name.trim() });
        const patch = (items: DictItem[]) =>
          sortByName(
            items.map((item) =>
              item.id === id ? { ...item, name: updated.name } : item,
            ),
          );
        set((state) =>
          kind === 'type'
            ? { types: patch(state.types) }
            : { units: patch(state.units) },
        );
      },

      removeItem: async (kind, id) => {
        await deleteRecord(kind, id);
        set((state) =>
          kind === 'type'
            ? { types: state.types.filter((item) => item.id !== id) }
            : { units: state.units.filter((item) => item.id !== id) },
        );
      },
    }),
    {
      // 只持久化状态数据，函数会被 JSON 序列化自然忽略
      name: 'gf-dict',
    },
  ),
);
