import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import '@douyinfe/semi-ui/dist/css/semi.min.css';
import './globals.css';
import './app-shell.scss';

import AppShell from './AppShell';

export const metadata: Metadata = {
  title: {
    default: '餐饮管理后台',
    template: '%s · 餐饮管理后台',
  },
  description: '菜品、原料与基础数据维护后台',
};

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang="zh-CN">
    <body>
      <AppShell>{children}</AppShell>
    </body>
  </html>
);

export default RootLayout;
