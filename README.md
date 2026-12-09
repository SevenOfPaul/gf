# 餐饮管理后台

Next.js 16（App Router）+ React 19 + Semi UI + Tailwind CSS v4 + Supabase。

## 安装

```bash
pnpm install
```

## 开发

```bash
pnpm dev          # http://localhost:8080
```

## 构建与运行

```bash
pnpm build        # 产物在 .next/
pnpm start        # 以生产模式启动，端口 8080
```

## 目录

- `src/app` — 路由（`/dish` 菜品管理、`/raw` 原料管理、`/misc` 杂项管理）
- `src/components` — 通用组件
- `src/lib` — Supabase 客户端与各表的数据访问
- `supabase-*.sql` — 需要在 Supabase SQL Editor 执行的结构/权限脚本
