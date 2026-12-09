import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  SideSheet,
  Space,
  Switch,
  Table,
  Toast,
  Typography,
} from '@douyinfe/semi-ui';
import type { FoodRecord } from '../../lib/foodApi';
import { listRecords, type MiscRecord } from '../../lib/miscApi';
import {
  createBom,
  deleteBom,
  listBomByFood,
  listRaws,
  updateBom,
  type RawBomInput,
  type RawBomRecord,
  type RawRecord,
} from '../../lib/rawBomApi';

interface BomDrawerProps {
  food: FoodRecord | null;
  onClose: () => void;
  /** 明细变化后通知外部刷新（例如总数） */
  onChanged?: () => void;
}

interface BomForm {
  raw: string | null;
  unit: string | null;
  size: number | null;
  is_over: boolean;
}

const EMPTY_FORM: BomForm = {
  raw: null,
  unit: null,
  size: null,
  is_over: false,
};

const BomDrawer = ({ food, onClose, onChanged }: BomDrawerProps) => {
  const [rows, setRows] = useState<RawBomRecord[]>([]);
  const [raws, setRaws] = useState<RawRecord[]>([]);
  const [units, setUnits] = useState<MiscRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [formVisible, setFormVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BomForm>(EMPTY_FORM);

  const foodId = food?.id ?? null;

  const loadRows = useCallback(async (id: string) => {
    setLoading(true);
    try {
      setRows(await listBomByFood(id));
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      Toast.error(
        message.includes('food_id')
          ? 'raw_bom 还没有 food_id 字段，请先执行 supabase-raw-bom-foodid.sql'
          : message || '加载原料明细失败',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!foodId) return;
    void loadRows(foodId);
    listRaws()
      .then(setRaws)
      .catch((error: unknown) => {
        Toast.error(error instanceof Error ? error.message : '加载原料失败');
      });
    listRecords('unit')
      .then(setUnits)
      .catch((error: unknown) => {
        Toast.error(error instanceof Error ? error.message : '加载单位失败');
      });
  }, [foodId, loadRows]);

  const rawOptions = useMemo(
    () => raws.map((item) => ({ label: item.name, value: item.id })),
    [raws],
  );
  const unitOptions = useMemo(
    () => units.map((item) => ({ label: item.name, value: item.id })),
    [units],
  );

  const rawNameOf = useMemo(() => {
    const map = new Map<string, string>();
    raws.forEach((item) => map.set(item.id, item.name));
    return (id: string | null) => (id ? (map.get(id) ?? '—') : '—');
  }, [raws]);

  const unitNameOf = useMemo(() => {
    const map = new Map<string, string>();
    units.forEach((item) => map.set(item.id, item.name));
    return (id: string | null) => (id ? (map.get(id) ?? '—') : '—');
  }, [units]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormVisible(true);
  };

  const openEdit = (record: RawBomRecord) => {
    setEditingId(record.id);
    setForm({
      raw: record.raw,
      unit: record.unit,
      size: record.size,
      is_over: record.is_over,
    });
    setFormVisible(true);
  };

  const handleSubmit = async () => {
    if (!foodId) return;
    if (!form.raw) {
      Toast.warning('请选择原料');
      return;
    }

    setSubmitting(true);
    try {
      const payload: RawBomInput = {
        food_id: foodId,
        raw: form.raw,
        unit: form.unit,
        size: form.size,
        is_over: form.is_over,
      };
      if (editingId) {
        await updateBom(editingId, payload);
      } else {
        await createBom(payload);
      }
      setFormVisible(false);
      Toast.success(editingId ? '已保存修改' : '已新增原料');
      await loadRows(foodId);
      onChanged?.();
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (record: RawBomRecord) => {
    if (!foodId) return;
    try {
      await deleteBom(record.id);
      Toast.success('已删除');
      await loadRows(foodId);
      onChanged?.();
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '删除失败');
    }
  };

  const columns = [
    {
      title: '原料',
      dataIndex: 'raw',
      render: (value: string | null) => (
        <span className="font-medium text-slate-800">{rawNameOf(value)}</span>
      ),
    },    {
      title: '用量',
      dataIndex: 'size',
      width: 90,
      render: (value: number | null) =>
        value === null ? (
          <span className="text-slate-300">—</span>
        ) : (
          <span className="inline-block min-w-[34px] rounded-lg bg-slate-100 px-2 py-0.5 text-center font-semibold tabular-nums text-slate-700">
            {value}
          </span>
        ),
    },
    {
      title: '单位',
      dataIndex: 'unit',
      width: 100,
      render: (value: string | null) => (
        <span className="text-slate-600">{unitNameOf(value)}</span>
      ),
    },

    {
      title: '准备完成',
      dataIndex: 'is_over',
      width: 104,
      render: (value: boolean) => (
        <span
          className={
            value
              ? 'inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs text-emerald-600'
              : 'inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500'
          }
        >
          {value ? '已备好' : '未备好'}
        </span>
      ),
    },
    {
      title: '操作',
      dataIndex: 'id',
      width: 130,
      render: (_value: unknown, record: RawBomRecord) => (
        <Space>
          <Button
            theme="borderless"
            style={{ borderRadius: 10 }}
            onClick={() => openEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定删除这条原料吗？"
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
    <SideSheet
      title={food ? `${food.name} · 原料构成` : '原料构成'}
      visible={!!food}
      onCancel={onClose}
      placement="right"
      width={720}
      maskClosable
      bodyStyle={{ padding: '16px 20px 24px' }}
    >
      {food && (
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4 border-b  pb-4">
            <div>
              <Typography.Title heading={5} style={{ marginBottom: 2 }}>
                原料明细
              </Typography.Title>
              <Typography.Text type="secondary">
                共 {rows.length} 种原料，单位取自「杂项管理 - 原料单位」。
              </Typography.Text>
            </div>
            <Button
              theme="solid"
              type="primary"
              style={{ height: 36, borderRadius: 12, paddingInline: 16 }}
              onClick={openCreate}
            >
              新增原料
            </Button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-solid border-slate-200/80 bg-white p-1.5">
            <Table
              columns={columns}
              dataSource={rows}
              rowKey="id"
              size="small"
              loading={loading}
              pagination={false}
              empty="还没有原料，点击右上角新增"
            />
          </div>
        </div>
      )}

      <Modal
        title={editingId ? '编辑原料' : '新增原料'}
        visible={formVisible}
        onOk={handleSubmit}
        onCancel={() => setFormVisible(false)}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={460}
        style={{ borderRadius: 22, overflow: 'hidden' }}
      >
        <div className="flex flex-col gap-4 pt-1">
          <div className="flex flex-col gap-2">
            <label
              className="text-[13px] font-medium text-slate-700"
              htmlFor="bom-raw"
            >
              原料 <span className="text-rose-500">*</span>
            </label>
            <Select
              id="bom-raw"
              placeholder="请选择原料"
              value={form.raw ?? undefined}
              optionList={rawOptions}
              filter
              style={{ width: '100%' }}
              onChange={(value) =>
                setForm((prev) => ({
                  ...prev,
                  raw: value ? String(value) : null,
                }))
              }
            />
          </div>
          <div className="flex flex-col gap-2">
            <label
              className="text-[13px] font-medium text-slate-700"
              htmlFor="bom-size"
            >
              用量
            </label>
            <InputNumber
              id="bom-size"
              placeholder="请输入用量"
              value={form.size ?? undefined}
              min={0}
              precision={0}
              style={{ width: '100%' }}
              onChange={(value) =>
                setForm((prev) => ({
                  ...prev,
                  size: typeof value === 'number' ? value : null,
                }))
              }
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              className="text-[13px] font-medium text-slate-700"
              htmlFor="bom-unit"
            >
              单位
            </label>
            <Select
              id="bom-unit"
              placeholder="请选择单位"
              value={form.unit ?? undefined}
              optionList={unitOptions}
              filter
              showClear
              style={{ width: '100%' }}
              onChange={(value) =>
                setForm((prev) => ({
                  ...prev,
                  unit: value ? String(value) : null,
                }))
              }
            />
          </div>


          <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
            <label
              className="text-[13px] font-medium text-slate-700"
              htmlFor="bom-ready"
            >
              准备完成
            </label>
            <Switch
              id="bom-ready"
              checked={form.is_over}
              onChange={(checked) =>
                setForm((prev) => ({ ...prev, is_over: checked }))
              }
            />
            <span className="text-xs text-slate-400">
              开启表示该原料已备好可用
            </span>
          </div>
        </div>
      </Modal>
    </SideSheet>
  );
};

export default BomDrawer;
