'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DatePicker,
  Select,
  Table,
  Toast,
  Typography,
} from '@douyinfe/semi-ui';
import {
  listFoodNames,
  listRecordRows,
  type RecordRow,
} from '../../lib/recordApi';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../lib/pagination';
import { useMounted } from '../../lib/hooks';
import { useDictStore } from '../../store/dictStore';

const WEEK_LABEL = [
  '周日',
  '周一',
  '周二',
  '周三',
  '周四',
  '周五',
  '周六',
];

const pad = (value: number) => String(value).padStart(2, '0');

/** 本地时区的当天 00:00:00.000 -> ISO，用于筛选取下界 */
const startOfDay = (date: Date) => {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.toISOString();
};

/** 本地时区的当天 23:59:59.999 -> ISO，用于筛选取上界 */
const endOfDay = (date: Date) => {
  const copy = new Date(date);
  copy.setHours(23, 59, 59, 999);
  return copy.toISOString();
};

/** 就餐时间：日期 + 星期 + 时分（本地时区） */
const splitLunchTime = (value: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    week: WEEK_LABEL[date.getDay()],
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
};

const formatStamp = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
};

const RecordPage = () => {
  const mounted = useMounted();
  /** 餐时字典来自本地缓存（zustand + localStorage），进页面不额外请求 */
  const lanuchTimes = useDictStore((state) => state.lanuchTimes);

  const [records, setRecords] = useState<RecordRow[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  /** 只按「某一天」筛选，不跨天 */
  const [day, setDay] = useState<Date | null>(null);
  const [meal, setMeal] = useState<string | null>(null);
  const [foodNames, setFoodNames] = useState<Map<string, string>>(new Map());

  const fromIso = useMemo(() => (day ? startOfDay(day) : null), [day]);
  const toIso = useMemo(() => (day ? endOfDay(day) : null), [day]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const { rows, total: count } = await listRecordRows({
        page,
        pageSize,
        from: fromIso,
        to: toIso,
        lanuchTime: meal,
      });
      setRecords(rows);
      setTotal(count);

      const ids = rows.flatMap((row) => row.food_id);
      setFoodNames(ids.length > 0 ? await listFoodNames(ids) : new Map());
    } catch (error) {
      Toast.error(
        error instanceof Error ? error.message : '加载就餐记录失败',
      );
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, fromIso, toIso, meal]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const mealNameOf = useMemo(() => {
    const map = new Map<string, string>();
    lanuchTimes.forEach((item) => map.set(item.id, item.name));
    return (id: string | null) => (id ? map.get(id) : undefined);
  }, [lanuchTimes]);

  const mealOptions = useMemo(
    () => [
      { value: '', label: '全部餐时' },
      ...lanuchTimes.map((item) => ({ value: item.id, label: item.name })),
    ],
    [lanuchTimes],
  );

  const filtered = Boolean(fromIso || toIso || meal);

  const columns = [
    {
      title: '就餐时间',
      dataIndex: 'lanuch_at',
      width: 190,
      render: (value: string | null) => {
        const parts = splitLunchTime(value);
        if (!parts) return <span className="text-slate-300">—</span>;
        return (
          <span className="flex flex-col leading-tight">
            <span className="font-medium tabular-nums text-slate-800">
              {parts.time}
            </span>
            <span className="mt-0.5 text-[12px] tabular-nums text-slate-400">
              {parts.date} {parts.week}
            </span>
          </span>
        );
      },
    },
    {
      title: '餐时',
      dataIndex: 'lanuch_time',
      width: 116,
      render: (value: string | null) => {
        const name = mealNameOf(value);
        if (!name) return <span className="text-slate-300">—</span>;
        return (
          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-[12.5px] font-medium text-amber-700">
            {name}
          </span>
        );
      },
    },
    {
      title: '菜品',
      dataIndex: 'food_id',
      render: (value: string[]) => {
        if (!value || value.length === 0) {
          return <span className="text-slate-300">—</span>;
        }
        return (
          <span className="flex flex-wrap gap-1.5">
            {value.map((id) => (
              <span
                key={id}
                className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-0.5 text-[12.5px] text-slate-700"
              >
                {foodNames.get(id) ?? '未知菜品'}
              </span>
            ))}
          </span>
        );
      },
    },
    {
      title: '备注',
      dataIndex: 'remark',
      render: (value: string | null) =>
        value ? (
          <span className="text-slate-600">{value}</span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    {
      title: '记录时间',
      dataIndex: 'created_at',
      width: 170,
      render: (value: string | undefined) => (
        <span className="tabular-nums text-slate-400">
          {formatStamp(value)}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Typography.Title
            heading={3}
            style={{ marginBottom: 0, fontSize: 22, letterSpacing: '-0.01em' }}
          >
            就餐记录
          </Typography.Title>
          <div className="mt-1.5 text-[13px] text-slate-500">
            {filtered
              ? `筛选到 ${total} 条记录，按就餐时间倒序。`
              : `共 ${total} 条记录，按就餐时间倒序，只读。`}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DatePicker
            type="date"
            size="large"
            placeholder="选择日期"
            value={day ?? undefined}
            style={{ width: 190 }}
            onChange={(date) => {
              const picked = Array.isArray(date) ? date[0] : date;
              setDay(picked instanceof Date ? picked : null);
              setPage(1);
            }}
          />
          <Select
            size="large"
            value={meal ?? ''}
            optionList={mounted ? mealOptions : [{ value: '', label: '全部餐时' }]}
            style={{ width: 148 }}
            onChange={(value) => {
              setMeal(value ? String(value) : null);
              setPage(1);
            }}
          />
        </div>
      </header>

      <section className="overflow-hidden rounded-3xl border border-solid border-slate-200/80 bg-white p-2 shadow-sm shadow-slate-200/60">
        <Table
          columns={columns}
          dataSource={records}
          rowKey="id"
          size="middle"
          loading={loading}
          pagination={{
            currentPage: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOpts: PAGE_SIZE_OPTIONS,
            onPageChange: (nextPage: number) => setPage(nextPage),
            onPageSizeChange: (nextSize: number) => {
              setPageSize(nextSize);
              setPage(1);
            },
          }}
          empty={filtered ? '当前筛选条件下没有记录' : '暂无就餐记录'}
        />
      </section>

      <div className="flex items-center gap-2 text-[12px] text-slate-400">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8h.01M11 12h1v4h1" />
        </svg>
        本页为只读视图，新增与修改请到数据录入端完成。
      </div>
    </div>
  );
};

export default RecordPage;
