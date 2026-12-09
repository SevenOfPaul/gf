'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Toast,
  Typography,
} from '@douyinfe/semi-ui';
import {
  countRawUsage,
  createRawRow,
  deleteRawRow,
  isDuplicateRaw,
  listRawRows,
  updateRawRow,
  type RawInput,
  type RawRow,
} from '../../lib/rawApi';
import { getPicUrls } from '../../lib/picApi';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../lib/pagination';
import { useDebounced } from '../../lib/hooks';
import ImagePicker from '../../components/ImagePicker';

const EMPTY_FORM: RawInput = { name: '', pic: null };

const formatTime = (value?: string) =>
  value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—';

const RawPage = () => {
  const [records, setRecords] = useState<RawRow[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebounced(keyword, 300);
  const [picUrls, setPicUrls] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RawInput>(EMPTY_FORM);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const { rows, total: count } = await listRawRows({
        page,
        pageSize,
        search: debouncedKeyword,
      });
      setRecords(rows);
      setTotal(count);

      const ids = rows
        .map((row) => row.pic)
        .filter((id): id is string => Boolean(id));
      setPicUrls(ids.length > 0 ? await getPicUrls(ids) : new Map());
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '加载原料失败');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedKeyword]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormVisible(true);
  };

  const openEdit = (record: RawRow) => {
    setEditingId(record.id);
    setForm({ name: record.name, pic: record.pic });
    setFormVisible(true);
  };

  const handleSubmit = async () => {
    const name = form.name.trim();
    if (!name) {
      Toast.warning('请输入原料名称');
      return;
    }

    setSubmitting(true);
    try {
      const duplicated = await isDuplicateRaw(name, editingId ?? undefined);
      if (duplicated) {
        Toast.warning('原料名称已存在');
        return;
      }

      if (editingId) {
        await updateRawRow(editingId, { name, pic: form.pic });
      } else {
        await createRawRow({ name, pic: form.pic });
      }

      setFormVisible(false);
      Toast.success(editingId ? '已保存修改' : '已新增原料');
      await loadList();
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (record: RawRow) => {
    try {
      const usage = await countRawUsage(record.id);
      if (usage && usage > 0) {
        Toast.warning(
          `「${record.name}」已被 ${usage} 条菜品原料引用，请先到菜品管理里移除`,
        );
        return;
      }

      await deleteRawRow(record.id);
      Toast.success('已删除');
      // 删完当前页最后一条时回退一页，避免停在空页
      if (records.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await loadList();
      }
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '删除失败');
    }
  };

  const columns = [
    {
      title: '图片',
      dataIndex: 'pic',
      width: 76,
      render: (value: string | null) => {
        const url = value ? picUrls.get(value) : null;
        return url ? (
          <img
            src={url}
            alt=""
            className="h-10 w-10 rounded-xl border border-solid border-slate-200/80 object-cover"
          />
        ) : (
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-[11px] text-slate-400">
            无图
          </span>
        );
      },
    },
    {
      title: '原料名称',
      dataIndex: 'name',
      render: (value: string) => (
        <span className="font-medium text-slate-800">{value}</span>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      width: 180,
      render: (value: string | undefined) => (
        <span className="tabular-nums text-slate-400">{formatTime(value)}</span>
      ),
    },
    {
      title: '操作',
      dataIndex: 'id',
      width: 140,
      render: (_value: unknown, record: RawRow) => (
        <Space>
          <Button
            theme="borderless"
            style={{ borderRadius: 10 }}
            onClick={() => openEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title={`确定删除「${record.name}」吗？`}
            content="删除后不可恢复。"
            okText="删除"
            cancelText="取消"
            onConfirm={() => handleDelete(record)}
          >
            <Button
              theme="borderless"
              type="danger"
              style={{ borderRadius: 10 }}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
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
            原料管理
          </Typography.Title>
          <div className="mt-1.5 text-[13px] text-slate-500">
            {debouncedKeyword
              ? `筛选到 ${total} 种原料。`
              : `共 ${total} 种原料，菜品的新增/编辑表单里可直接选用。`}
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Input
            showClear
            value={keyword}
            placeholder="搜索原料名称"
            style={{ width: 240, height: 38, borderRadius: 14 }}
            onChange={(value) => {
              setKeyword(value);
              setPage(1);
            }}
            prefix={
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="text-slate-400"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.2-3.2" />
              </svg>
            }
          />
          <Button
            theme="solid"
            type="primary"
            style={{ height: 38, borderRadius: 14, paddingInline: 18 }}
            onClick={openCreate}
          >
            新增原料
          </Button>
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
          empty="暂无原料，点击右上角新增"
        />
      </section>

      <Modal
        title={editingId ? '编辑原料' : '新增原料'}
        visible={formVisible}
        onOk={handleSubmit}
        onCancel={() => setFormVisible(false)}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={440}
        style={{ borderRadius: 24, overflow: 'hidden' }}
      >
        <div className="flex flex-col gap-4 pt-1">
          <div className="flex flex-col gap-2">
            <label
              className="text-[13px] font-medium text-slate-700"
              htmlFor="raw-name"
            >
              原料名称 <span className="text-rose-500">*</span>
            </label>
            <Input
              id="raw-name"
              value={form.name}
              placeholder="例如：鸡胸肉 / 土豆 / 食用油"
              maxLength={60}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, name: value }))
              }
              onEnterPress={handleSubmit}
            />
          </div>

          <ImagePicker
            value={form.pic}
            onChange={(pic) => setForm((prev) => ({ ...prev, pic }))}
            label="原料图片"
          />
        </div>
      </Modal>
    </div>
  );
};

export default RawPage;
