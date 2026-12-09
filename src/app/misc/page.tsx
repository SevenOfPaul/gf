'use client';

import { useCallback, useEffect, useState } from 'react';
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
import { countFoodsByType } from '../../lib/foodApi';
import { useMounted } from '../../lib/hooks';
import {
  useDictStore,
  type DictItem,
  type DictKind,
} from '../../store/dictStore';

interface ResourceConfig {
  key: DictKind;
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
  {
    key: 'lanuch_time',
    title: '餐时管理',
    badge: '时',
    description: '维护就餐时段（早饭 / 中饭 / 晚饭…），就餐记录按此归类。',
    nameLabel: '餐时名称',
    namePlaceholder: '例如：早饭',
    accent: '#8b5cf6',
  },
];

const MiscPage = () => {
  const mounted = useMounted();

  /** 三个字典都来自本地缓存，页面加载即用，不再请求数据库 */
  const types = useDictStore((state) => state.types);
  const units = useDictStore((state) => state.units);
  const lanuchTimes = useDictStore((state) => state.lanuchTimes);
  const syncing = useDictStore((state) => state.syncing);
  const ensureLoaded = useDictStore((state) => state.ensureLoaded);
  const refresh = useDictStore((state) => state.refresh);
  const createItem = useDictStore((state) => state.createItem);
  const renameItem = useDictStore((state) => state.renameItem);
  const removeItem = useDictStore((state) => state.removeItem);

  const [activeKey, setActiveKey] = useState<DictKind | null>(null);
  const [typeUsage, setTypeUsage] = useState<Map<string, number>>(new Map());
  const [formVisible, setFormVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');

  const active = RESOURCES.find((item) => item.key === activeKey);
  const counts: Record<DictKind, number> = {
    type: types.length,
    unit: units.length,
    lanuch_time: lanuchTimes.length,
  };
  const rows: DictItem[] =
    activeKey === 'type'
      ? types
      : activeKey === 'unit'
        ? units
        : activeKey === 'lanuch_time'
          ? lanuchTimes
          : [];

  useEffect(() => {
    void ensureLoaded().catch((error: unknown) => {
      Toast.error(error instanceof Error ? error.message : '加载基础字典失败');
    });
  }, [ensureLoaded]);

  /** 只有打开分类抽屉时才统计一次各分类下的菜品数 */
  const loadTypeUsage = useCallback(async () => {
    try {
      setTypeUsage(await countFoodsByType());
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '统计菜品数量失败');
    }
  }, []);

  const openDrawer = (key: DictKind) => {
    setActiveKey(key);
    setFormVisible(false);
    if (key === 'type') void loadTypeUsage();
  };

  const handleSync = async () => {
    try {
      await refresh();
      if (activeKey === 'type') await loadTypeUsage();
      Toast.success('已同步最新字典');
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '同步失败');
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setFormVisible(true);
  };

  const openEdit = (record: DictItem) => {
    setEditingId(record.id);
    setName(record.name);
    setFormVisible(true);
  };

  const handleSubmit = async () => {
    if (!activeKey) return;

    const trimmed = name.trim();
    if (!trimmed) {
      Toast.warning(`请输入${active?.nameLabel ?? '名称'}`);
      return;
    }

    const duplicated = rows.some(
      (item) =>
        item.id !== editingId &&
        item.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicated) {
      Toast.warning('名称已存在，请更换一个');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await renameItem(activeKey, editingId, trimmed);
        Toast.success('已保存修改');
      } else {
        await createItem(activeKey, trimmed);
        Toast.success('已新增');
      }
      setFormVisible(false);
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (record: DictItem) => {
    if (!activeKey) return;

    if (activeKey === 'type') {
      const used = typeUsage.get(record.id) ?? 0;
      if (used > 0) {
        Toast.warning(`「${record.name}」下还有 ${used} 道菜品，请先调整菜品分类`);
        return;
      }
    }

    try {
      await removeItem(activeKey, record.id);
      Toast.success('已删除');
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
    ...(activeKey === 'type'
      ? [
          {
            title: '引用',
            dataIndex: 'id',
            width: 110,
            render: (value: string) => {
              const used = typeUsage.get(value) ?? 0;
              return (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
                  {used} 道菜品
                </span>
              );
            },
          },
        ]
      : []),
    {
      title: '操作',
      dataIndex: 'id',
      width: 140,
      render: (_value: unknown, record: DictItem) => (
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
            content={
              activeKey === 'type' && (typeUsage.get(record.id) ?? 0) > 0
                ? `该分类下还有 ${typeUsage.get(record.id)} 道菜品，删除会失败。`
                : '删除后不可恢复。'
            }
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
            杂项管理
          </Typography.Title>
          <div className="mt-1.5 text-[13px] text-slate-500">
            基础字典缓存在本地，每 30 分钟自动从云端同步一次。
          </div>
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
                共 {mounted ? counts[resource.key] : '—'} 条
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
        onCancel={() => setActiveKey(null)}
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
                dataSource={rows}
                rowKey="id"
                size="small"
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
            value={name}
            placeholder={active?.namePlaceholder}
            onChange={setName}
            onEnterPress={handleSubmit}
          />
        </div>
      </Modal>
    </div>
  );
};

export default MiscPage;
