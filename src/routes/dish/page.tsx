import { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from '@modern-js/runtime/head';
import {
  Button,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  TextArea,
  Toast,
  Typography,
} from '@douyinfe/semi-ui';
import {
  createFood,
  deleteFood,
  isDuplicateFoodName,
  listFoods,
  updateFood,
  type FoodInput,
  type FoodRecord,
} from '../../lib/foodApi';
import { listRecords, type MiscRecord } from '../../lib/miscApi';
import {
  createBom,
  deleteBom,
  listBomByFood,
  listRaws,
  updateBom,
  type RawBomInput,
  type RawRecord,
} from '../../lib/rawBomApi';
import BomDrawer from './BomDrawer';
import BomLinesEditor, { type BomLine } from './BomLinesEditor';
import ImagePicker from '../../components/ImagePicker';
import { getPicUrls } from '../../lib/picApi';

const EMPTY_FORM: FoodInput = {
  name: '',
  remark: '',
  type: null,
  pic: null,
};

const formatTime = (value?: string) =>
  value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—';

const DishPage = () => {
  const [records, setRecords] = useState<FoodRecord[]>([]);
  const [picUrls, setPicUrls] = useState<Map<string, string>>(new Map());
  const [types, setTypes] = useState<MiscRecord[]>([]);
  const [units, setUnits] = useState<MiscRecord[]>([]);
  const [raws, setRaws] = useState<RawRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FoodInput>(EMPTY_FORM);
  const [bomFood, setBomFood] = useState<FoodRecord | null>(null);
  const [bomLines, setBomLines] = useState<BomLine[]>([]);
  /** 编辑时数据库里原有的明细 id，用于保存时对账删除 */
  const [bomOriginIds, setBomOriginIds] = useState<string[]>([]);

  const typeNameOf = useMemo(() => {
    const map = new Map<string, string>();
    types.forEach((item) => map.set(item.id, item.name));
    return (id: string | null) => (id ? (map.get(id) ?? '—') : '—');
  }, [types]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listFoods();
      setRecords(rows);

      const ids = rows
        .map((row) => row.pic)
        .filter((id): id is string => Boolean(id));
      setPicUrls(ids.length > 0 ? await getPicUrls(ids) : new Map());
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '加载菜品失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList();
    listRecords('type')
      .then(setTypes)
      .catch((error: unknown) => {
        Toast.error(
          error instanceof Error ? error.message : '加载菜品分类失败',
        );
      });
    listRecords('unit')
      .then(setUnits)
      .catch((error: unknown) => {
        Toast.error(error instanceof Error ? error.message : '加载单位失败');
      });
    listRaws()
      .then(setRaws)
      .catch((error: unknown) => {
        Toast.error(error instanceof Error ? error.message : '加载原料失败');
      });
  }, [loadList]);

  const typeOptions = useMemo(
    () => types.map((item) => ({ label: item.name, value: item.id })),
    [types],
  );

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setBomLines([]);
    setBomOriginIds([]);
    setFormVisible(true);
  };

  const openEdit = (record: FoodRecord) => {
    setEditingId(record.id);
    setForm({
      name: record.name,
      remark: record.remark ?? '',
      type: record.type,
      pic: record.pic,
    });
    setBomLines([]);
    setBomOriginIds([]);
    setFormVisible(true);

    listBomByFood(record.id)
      .then((rows) => {
        setBomLines(
          rows.map((row) => ({
            key: `db-${row.id}`,
            id: row.id,
            raw: row.raw,
            unit: row.unit,
            size: row.size,
            is_over: row.is_over,
          })),
        );
        setBomOriginIds(rows.map((row) => row.id));
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : '';
        Toast.error(
          message.includes('food_id')
            ? 'raw_bom 还没有 food_id 字段，请先执行 supabase-raw-bom-foodid.sql'
            : message || '加载原料明细失败',
        );
      });
  };

  /** 保存明细：已有行 update、新行 insert、被删行 delete */
  const syncBom = async (foodId: string, lines: BomLine[]) => {
    const keptIds = new Set(
      lines.filter((line) => line.id).map((line) => line.id as string),
    );
    const removed = bomOriginIds.filter((id) => !keptIds.has(id));
    await Promise.all(removed.map((id) => deleteBom(id)));

    for (const line of lines) {
      const payload: RawBomInput = {
        food_id: foodId,
        raw: line.raw,
        unit: line.unit,
        size: line.size,
        is_over: line.is_over,
      };
      if (line.id) {
        await updateBom(line.id, payload);
      } else {
        await createBom(payload);
      }
    }
  };

  const handleSubmit = async () => {
    const name = form.name.trim();
    if (!name) {
      Toast.warning('请输入菜品名称');
      return;
    }

    const isBlankLine = (line: BomLine) =>
      !line.raw && !line.unit && line.size === null && !line.is_over;
    const linesToSave = bomLines.filter((line) => !isBlankLine(line));
    const lineWithoutRaw = linesToSave.find((line) => !line.raw);
    if (lineWithoutRaw) {
      Toast.warning('有原料行还没选原料，请选择后再保存');
      return;
    }

    setSubmitting(true);
    try {
      const duplicated = await isDuplicateFoodName(
        name,
        editingId ?? undefined,
      );
      if (duplicated) {
        Toast.warning('菜品名称已存在');
        return;
      }

      const payload: FoodInput = {
        name,
        remark: form.remark.trim(),
        type: form.type,
        pic: form.pic,
      };
      const food = editingId
        ? await updateFood(editingId, payload)
        : await createFood(payload);

      // 没有原料行时跳过明细写入，避免多余请求
      if (linesToSave.length > 0 || bomOriginIds.length > 0) {
        await syncBom(food.id, linesToSave);
      }

      setFormVisible(false);
      Toast.success(editingId ? '已保存修改' : '已新增菜品');
      await loadList();
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      Toast.error(
        message.includes('food_id')
          ? 'raw_bom 还没有 food_id 字段，请先执行 supabase-raw-bom-foodid.sql'
          : message || '保存失败',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (record: FoodRecord) => {
    try {
      await deleteFood(record.id);
      Toast.success('已删除');
      await loadList();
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
      title: '菜品名称',
      dataIndex: 'name',
      render: (value: string) => (
        <span className="font-medium text-slate-800">{value}</span>
      ),
    },
    {
      title: '分类',
      dataIndex: 'type',
      width: 140,
      render: (value: string | null) =>
        value ? (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
            {typeNameOf(value)}
          </span>
        ) : (
          <span className="text-slate-400">未分类</span>
        ),
    },

    {
      title: '创建时间',
      dataIndex: 'created_at',
      width: 180,
      render: (value: string | undefined) => (
        <span className="tabular-nums text-slate-400">{formatTime(value)}</span>
      ),
    },    {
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
      title: '操作',
      dataIndex: 'id',
      width: 200,
      render: (_value: unknown, record: FoodRecord) => (
        <Space>
          <Button
            theme="borderless"
            style={{ borderRadius: 10 }}
            onClick={() => setBomFood(record)}
          >
            原料构成
          </Button>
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
        <title>菜品管理</title>
      </Helmet>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Typography.Title
            heading={3}
            style={{ marginBottom: 0, fontSize: 22, letterSpacing: '-0.01em' }}
          >
            菜品管理
          </Typography.Title>
          <div className="mt-1.5 text-[13px] text-slate-500">
            共 {records.length} 道菜品，新增时可直接录入原料构成。
          </div>
        </div>
        <Button
          theme="solid"
          type="primary"
          style={{ height: 38, borderRadius: 14, paddingInline: 18 }}
          onClick={openCreate}
        >
          新增菜品
        </Button>
      </header>

      <section className="overflow-hidden rounded-3xl border border-solid border-slate-200/80 bg-white p-2 shadow-sm shadow-slate-200/60">
        <Table
          columns={columns}
          dataSource={records}
          rowKey="id"
          size="middle"
          loading={loading}
          pagination={false}
          empty="暂无菜品，点击右上角新增"
        />
      </section>

      <Modal
        title={editingId ? '编辑菜品' : '新增菜品'}
        visible={formVisible}
        onOk={handleSubmit}
        onCancel={() => setFormVisible(false)}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={840}
        style={{ borderRadius: 24, overflow: 'hidden' }}
        bodyStyle={{ maxHeight: '68vh', overflowY: 'auto', paddingTop: 8 }}
      >
        <div className="flex flex-col gap-4 pt-1">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label
                className="text-[13px] font-medium text-slate-700"
                htmlFor="food-name"
              >
                菜品名称 <span className="text-rose-500">*</span>
              </label>
              <Input
                id="food-name"
                value={form.name}
                placeholder="例如：宫保鸡丁"
                maxLength={60}
                onChange={(value) =>
                  setForm((prev) => ({ ...prev, name: value }))
                }
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                className="text-[13px] font-medium text-slate-700"
                htmlFor="food-type"
              >
                菜品分类
              </label>
              <Select
                id="food-type"
                placeholder="请选择分类"
                value={form.type ?? undefined}
                optionList={typeOptions}
                filter
                showClear
                style={{ width: '100%' }}
                onChange={(value) =>
                  setForm((prev) => ({
                    ...prev,
                    type: value ? String(value) : null,
                  }))
                }
              />
            </div>
          </div>
          <div className="cursor-pointer">

        
          <ImagePicker 
            value={form.pic}
            onChange={(pic) => setForm((prev) => ({ ...prev, pic }))}
            label="菜品图片"
          />
  </div>
          <div className="flex flex-col gap-2">
            <label
              className="text-[13px] font-medium text-slate-700"
              htmlFor="food-remark"
            >
              备注
            </label>
            <TextArea
              id="food-remark"
              value={form.remark}
              placeholder="口味、做法等补充说明（可留空）"
              autosize={{ minRows: 2, maxRows: 5 }}
              maxCount={200}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, remark: value }))
              }
            />
          </div>

          <BomLinesEditor
            lines={bomLines}
            onChange={setBomLines}
            raws={raws}
            units={units}
            onRawCreated={(raw) =>
              setRaws((prev) =>
                [...prev, raw].sort((a, b) => a.name.localeCompare(b.name)),
              )
            }
          />
        </div>
      </Modal>

      <BomDrawer
        food={bomFood}
        onClose={() => setBomFood(null)}
        onChanged={loadList}
      />
    </div>
  );
};

export default DishPage;
