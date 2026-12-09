'use client';

import { createRoot } from 'react-dom/client';
import { semiGlobal } from '@douyinfe/semi-ui';

/**
 * Semi UI 内部的 Portal（Modal / SideSheet / Select / Popconfirm / Toast）渲染时
 * 需要 react-dom 的 createRoot，而 React 19 已经把它挪到了 react-dom/client。
 * 必须在任何 Semi 组件渲染之前注入，否则控制台会报
 * "[Semi UI] createRoot is not available"。
 *
 * 文档：https://semi.design/zh-CN/ecosystem/react19
 */
(
  semiGlobal.config as { createRoot?: typeof createRoot }
).createRoot = createRoot;

export {};
