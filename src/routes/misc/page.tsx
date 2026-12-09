import { useCallback, useEffect, useState } from 'react';
import { Helmet } from '@modern-js/runtime/head';
import {
  Button,
  Input,
  Modal,
  Popconfirm,
  SideSheet,
  Space,
  Table,
  Toast,
  Typography,
} from '@douyinfe/semi-ui';
import {
  createRecord,
  deleteRecord,
  isDuplicateName,
  listRecords,
  updateRecord,
  type MiscRecord,
  type MiscRecordInput,
  type MiscTable,
} from '../../lib/miscApi';

interface ResourceConfig {
  key: MiscTable;
  title: string;
  badge: string;
  description: string;
  nameLabel: string;
  namePlaceholder: string;
  accent: string;
}

const RESOURCES: ResourceConfig[] = [
  {
    key: 'type',
    title: '菜品分类',
    badge: '分',
    description: '维护菜品所属分类，用于点餐与菜单展示时归类。',
    nameLabel: '分类名称',
    namePlaceholder: '例如：热菜',
    accent: '#f59e0b',
  },
  {
    key: 'unit',
    title: '原料单位',
    badge: '位',
    description: '维护原料计量单位，用于采购、库存与配方计算。',
    nameLabel: '单位名称',
    namePlaceholder: '例如：千克',
    accent: '#0ea5e9',
  },
];

const EMPTY_FORM: MiscRecordInput = { name: '' };

const formatTime = (value?: string) =>
  value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—';

const MiscPage = () => {
  const [counts, setCounts] = useState<Record<MiscTable, number>>({
    type: 0,
    unit: 0,
  });
  const [activeKey, setActiveKey] = useState<MiscTable | null>(null);
  const [records, setRecords] = useState<MiscRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MiscRecordInput>(EMPTY_FORM);

  const active = RESOURCES.find((item) => item.key === activeKey);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [types, units] = await Promise.all([
          listRecords('type'),
          listRecords('unit'),
        ]);
        if (!cancelled) {
          setCounts({ type: types.length, unit: units.length });
        }
      } catch (error) {
        if (!cancelled) {
          Toast.error(error instanceof Error ? error.message : '加载数据失败');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadList = useCallback(async (key: MiscTable) => {
    setLoading(true);
    try {
      const next = await listRecords(key);
      setRecords(next);
      setCounts((prev) => ({ ...prev, [key]: next.length }));
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '加载数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const openDrawer = (key: MiscTable) => {
    setActiveKey(key);
    setRecords([]);
    void loadList(key);
  };

  const closeDrawer = () => {
    setActiveKey(null);
    setFormVisible(false);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormVisible(true);
  };

  const openEdit = (record: MiscRecord) => {
    setEditingId(record.id);
    setForm({ name: record.name });
    setFormVisible(true);
  };

  const handleSubmit = async () => {
    if (!activeKey) return;

    const name = form.name.trim();
    if (!name) {
      Toast.warning(`请输入${active?.nameLabel ?? '名称'}`);
      return;
    }

    setSubmitting(true);
    try {
      const duplicated = await isDuplicateName(
        activeKey,
        name,
        editingId ?? undefined,
      );
      if (duplicated) {
        Toast.warning('名称已存在，请更换一个');
        return;
      }

      if (editingId) {
        await updateRecord(activeKey, editingId, { name });
      } else {
        await createRecord(activeKey, { name });
      }

      setFormVisible(false);
      Toast.success(editingId ? '已保存修改' : '已新增');
      await loadList(activeKey);
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (record: MiscRecord) => {
    if (!activeKey) return;
    try {
      await deleteRecord(activeKey, record.id);
      Toast.success('已删除');
      await loadList(activeKey);
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '删除失败');
    }
  };

  const columns = [
    {
      title: active?.nameLabel ?? '名称',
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
      render: (_value: unknown, record: MiscRecord) => (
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
      <Helmet>
        <title>杂项管理</title>
      </Helmet>

      <header>
        <Typography.Title
          heading={3}
          style={{ marginBottom: 0, fontSize: 22, letterSpacing: '-0.01em' }}
        >
          杂项管理
        </Typography.Title>
        <div className="mt-1.5 text-[13px] text-slate-500">
          集中维护菜品分类、原料单位等基础字典，点击卡片进入管理。
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {RESOURCES.map((resource) => (
          <button
            type="button"
            key={resource.key}
            className="group flex cursor-pointer appearance-none flex-col items-start gap-3 rounded-3xl border border-solid border-slate-200/80 bg-white p-6 text-left font-[inherit] shadow-sm shadow-slate-200/60 transition duration-200 hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-lg hover:shadow-amber-100/60"
            onClick={() => openDrawer(resource.key)}
          >
            <span
              className="grid h-11 w-11 place-items-center rounded-2xl text-base font-semibold text-white shadow-sm"
              style={{ backgroundColor: resource.accent }}
              aria-hidden="true"
            >
              {resource.badge}
            </span>
            <span className="text-[15px] font-semibold text-slate-800">
              {resource.title}
            </span>
            <span className="text-[12.5px] leading-relaxed text-slate-500">
              {resource.description}
            </span>
            <span className="mt-auto flex w-full items-center justify-between pt-2">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
                共 {counts[resource.key]} 条
              </span>
              <span className="text-xs font-medium text-amber-600 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                进入管理 →
              </span>
            </span>
          </button>
        ))}
      </div>

      <SideSheet
        title={active?.title ?? ''}
        visible={!!activeKey}
        onCancel={closeDrawer}
        placement="right"
        width={640}
        maskClosable
        closable
        bodyStyle={{ padding: '16px 20px 24px' }}
      >
        {active && (
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4 border-b pb-4">
              <div>
                <Typography.Title heading={4} style={{ marginBottom: 2 }}>
                  {active.title}列表
                </Typography.Title>
                <Typography.Text type="secondary">
                  {active.description}
                </Typography.Text>
              </div>
              <Button
                theme="solid"
                type="primary"
                style={{ height: 36, borderRadius: 12, paddingInline: 16 }}
                onClick={openCreate}
              >
                新增{active.title}
              </Button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-solid border-slate-200/80 bg-white p-1.5">
              <Table
                columns={columns}
                dataSource={records}
                rowKey="id"
                size="small"
                loading={loading}
                pagination={false}
                empty="暂无数据，点击右上角新增"
              />
            </div>
          </div>
        )}
      </SideSheet>

      <Modal
        title={`${editingId ? '编辑' : '新增'}${active?.title ?? ''}`}
        visible={formVisible}
        onOk={handleSubmit}
        onCancel={() => setFormVisible(false)}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={420}
        style={{ borderRadius: 22, overflow: 'hidden' }}
      >
        <div className="flex flex-col gap-2 pt-1">
          <label
            className="text-[13px] font-medium text-slate-700"
            htmlFor="misc-name"
          >
            {active?.nameLabel ?? '名称'}{' '}
            <span className="text-rose-500">*</span>
          </label>
          <Input
            id="misc-name"
            value={form.name}
            placeholder={active?.namePlaceholder}
            onChange={(value) => setForm({ name: value })}
          />
        </div>
      </Modal>
    </div>
  );
};

export default MiscPage;
