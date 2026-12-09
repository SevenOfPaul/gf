'use client';

// 必须最先执行：给 Semi UI 注入 React 19 的 createRoot
import '../lib/semi-react19';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Nav } from '@douyinfe/semi-ui';
import { useDictStore } from '../store/dictStore';

const SIDEBAR_WIDTH = 236;
const SIDEBAR_COLLAPSED_WIDTH = 68;

interface NavEntry {
  itemKey: string;
  text: string;
  icon: ReactNode;
}

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

const NAV_ENTRIES: NavEntry[] = [
  {
    itemKey: '/dish',
    text: '菜品管理',
    icon: (
      <svg {...iconProps}>
        <path d="M4 4h16v5a8 8 0 0 1-16 0V4Z" />
        <path d="M2 4h20" />
        <path d="M12 17v4" />
        <path d="M8 21h8" />
      </svg>
    ),
  },
  {
    itemKey: '/raw',
    text: '原料管理',
    icon: (
      <svg {...iconProps}>
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    ),
  },
  {
    itemKey: '/record',
    text: '就餐记录',
    icon: (
      <svg {...iconProps}>
        <path d="M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
        <path d="M8 9h8M8 13h8M8 17h4" />
      </svg>
    ),
  },
  {
    itemKey: '/misc',
    text: '杂项管理',
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="3" width="7" height="7" rx="1.6" />
        <rect x="14" y="3" width="7" height="7" rx="1.6" />
        <rect x="3" y="14" width="7" height="7" rx="1.6" />
        <rect x="14" y="14" width="7" height="7" rx="1.6" />
      </svg>
    ),
  },
];

const AppShell = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const startAutoSync = useDictStore((state) => state.startAutoSync);
  const ensureLoaded = useDictStore((state) => state.ensureLoaded);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)');
    const apply = () => setCollapsed(query.matches);
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, []);

  /** 字典（分类 / 单位 / 餐时）：过期才拉，缓存新鲜时 0 请求 */
  useEffect(() => {
    void ensureLoaded().catch(() => undefined);
  }, [ensureLoaded]);

  /** 分类 / 单位 / 餐时每半小时自动从云端拉一次 */
  useEffect(() => startAutoSync(), [startAutoSync]);

  const sidebarWidth = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH;

  const selectedKeys = NAV_ENTRIES.filter((entry) =>
    (pathname ?? '').startsWith(entry.itemKey),
  ).map((entry) => entry.itemKey);

  return (
    <div className="flex min-h-screen bg-slate-100/80 text-slate-800 antialiased">
      <aside
        className="fixed inset-y-0 left-0 z-20 border-r border-solid border-slate-200/80 bg-white/90 backdrop-blur transition-[width] duration-200"
        style={{ width: sidebarWidth }}
      >
        <Nav
          className="app-nav"
          style={{ height: '100%', width: '100%' }}
          items={NAV_ENTRIES}
          isCollapsed={collapsed}
          selectedKeys={selectedKeys}
          onSelect={({ itemKey }) => {
            if (itemKey) router.push(String(itemKey));
          }}
          header={{
            logo: (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-[15px] font-bold text-white shadow-sm shadow-amber-500/30">
                餐
              </span>
            ),
            text: (
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="whitespace-nowrap text-[13.5px] font-semibold text-slate-900">
                  干饭后台
                </span>
                <span className="whitespace-nowrap text-[10.5px] uppercase tracking-[0.08em] text-slate-400">
                  Management
                </span>
              </span>
            ),
          }}
          footer={
            <div className="whitespace-nowrap text-[11.5px] text-slate-400">
              数据源：PP之家
            </div>
          }
        />
      </aside>

      <main
        className="min-w-0 flex-1 px-8 pt-8 pb-12 transition-[margin] duration-200 max-[900px]:px-4"
        style={{ marginLeft: sidebarWidth }}
      >
        {children}
      </main>
    </div>
  );
};

export default AppShell;
