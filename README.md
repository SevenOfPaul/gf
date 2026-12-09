# 干饭后台

Next.js 16（App Router）+ React 19 + Semi UI + Tailwind CSS v4 + Supabase。

## 安装

```bash
pnpm install
```

## 开发

```bash
pnpm dev          # http://localhost:8080
```

## 构建与部署

```bash
pnpm build        # next.config.ts 里开了 output: 'export'，产物是纯静态文件 out/
```

- 部署：把 `out/` 整个目录交给 EdgeOne Pages / Nginx / 任意静态托管即可。
- **注意**：静态导出后没有 Node 服务，`next start` 不再可用（会直接报错）。本地想预览产物，用任意静态服务器指向 `out/` 即可。

## 目录

- `src/app` — 路由（`/dish` 菜品管理、`/raw` 原料管理、`/misc` 杂项管理）
- `src/components` — 通用组件
- `src/lib` — Supabase 客户端与各表的数据访问（`pagination.ts` 是共用的分页类型与工具）
- `supabase-*.sql` — 需要在 Supabase SQL Editor 执行的结构/权限脚本
