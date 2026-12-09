# 餐饮管理后台（gf）

Next.js 16 App Router + React 19 + Semi UI + Tailwind CSS v4 + Supabase。

## 技术约束

- UI 组件库用 **Semi UI**（`@douyinfe/semi-ui`）。Semi 里没有的组件再联系我，不要自己换别的库。
- 手写美化用 **Sass + Tailwind**。
- 数据库用 **Supabase**，接口不存在时联系我。

## 目录约定

```
src/app/            路由（App Router）
  layout.tsx        server component：metadata + 全局样式引入
  AppShell.tsx      client component：Semi Nav 侧边栏 + main 容器
  globals.css       Tailwind v4 入口（故意不引 preflight，避免重置 Semi）
  app-shell.scss    Semi Nav 内部结构覆盖
  page.tsx          / → redirect('/dish')
  dish/  raw/  misc/  各页面均为 client component
src/components/     通用组件（ImagePicker）
src/lib/            数据访问层（supabase/*、*Api.ts）
```

## 关键注意点

- **所有页面文件必须带 `'use client'`**（用了 hooks / Semi 组件）。
- 页面标题：`page.tsx` 无法导出 metadata（是 client），标题统一在 `layout.tsx` 的 `metadata` 里配。
- Tailwind v4 写法固定用 `@layer theme, base, components, utilities;` + `@import 'tailwindcss/theme.css' layer(theme);` + `@import 'tailwindcss/utilities.css' layer(utilities);`。**不要改成 `@tailwind base`**（v3 语法，v4 无效），也不要引入 preflight（会重置 Semi）。代价是边框必须显式写 `border-solid`。
- Supabase 配置在 `src/lib/supabase/config.ts`，优先读 `NEXT_PUBLIC_SUPABASE_*`，读不到时回落到内置常量。
- 命令：`npm run dev`（8080）、`npm run build`、`npm run start`。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
