import { useMemo, useState } from 'react';
import {
  Button,
  Input,
  InputNumber,
  Modal,
  Select,
  Switch,
  Toast,
} from '@douyinfe/semi-ui';
import type { MiscRecord } from '../../lib/miscApi';
import {
  createRaw,
  isDuplicateRawName,
  type RawRecord,
} from '../../lib/rawBomApi';

export interface BomLine {
  /** 本地唯一 key，用于 React 渲染 */
  key: string;
  /** 数据库已有记录的 id；新增行为 undefined */
  id?: string;
  raw: string | null;
  unit: string | null;
  size: number | null;
  /** 是否准备完成 */
  is_over: boolean;
}

export const createEmptyLine = (): BomLine => ({
  key: `line-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  raw: null,
  unit: null,
  size: null,
  is_over: false,
});

interface BomLinesEditorProps {
  lines: BomLine[];
  onChange: (lines: BomLine[]) => void;
  raws: RawRecord[];
  units: MiscRecord[];
  /** 新建原料成功后，父组件需要把新原料补进下拉选项 */
  onRawCreated: (raw: RawRecord) => void;
}

const GRID_COLS =
  'grid grid-cols-[minmax(0,1fr)_104px_84px_88px_52px] items-center gap-2';

const BomLinesEditor = ({
  lines,
  onChange,
  raws,
  units,
  onRawCreated,
}: BomLinesEditorProps) => {
  const [rawModalFor, setRawModalFor] = useState<string | null>(null);
  const [rawName, setRawName] = useState('');
  const [rawSubmitting, setRawSubmitting] = useState(false);

  const rawOptions = useMemo(
    () => raws.map((item) => ({ label: item.name, value: item.id })),
    [raws],
  );
  const unitOptions = useMemo(
    () => units.map((item) => ({ label: item.name, value: item.id })),
    [units],
  );

  const patchLine = (key: string, patch: Partial<BomLine>) => {
    onChange(
      lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  };

  const removeLine = (key: string) => {
    onChange(lines.filter((line) => line.key !== key));
  };

  const addLine = () => {
    onChange([...lines, createEmptyLine()]);
  };

  const openRawModal = (key: string) => {
    setRawModalFor(key);
    setRawName('');
  };

  const handleCreateRaw = async (lineKey: string) => {
    const name = rawName.trim();
    if (!name) {
      Toast.warning('请输入原料名称');
      return;
    }

    setRawSubmitting(true);
    try {
      if (await isDuplicateRawName(name)) {
        Toast.warning('该原料已存在，请直接从下拉选择');
        return;
      }
      const created = await createRaw(name);
      onRawCreated(created);
      patchLine(lineKey, { raw: created.id });
      setRawModalFor(null);
      Toast.success(`已新建原料「${created.name}」`);
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '新建原料失败');
    } finally {
      setRawSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-solid border-slate-200/80 bg-slate-50/70 p-4">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-slate-700">
          原料构成
        </span>
        <Button
          size="small"
          theme="light"
          style={{ borderRadius: 10 }}
          onClick={addLine}
        >
          + 添加原料
        </Button>
      </div>

      {lines.length === 0 && (
        <div className="rounded-xl border border-dashed border-solid border-slate-300 bg-white/80 px-4 py-6 text-center text-xs text-slate-400">
          还没有原料，点击「+ 添加原料」开始录入，下拉里可直接新建原料
        </div>
      )}

      {lines.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className={`${GRID_COLS} px-2 text-[12px] text-slate-400`}>
            <span>原料</span>
            <span>单位</span>
            <span>用量</span>
            <span className="text-center">准备完成</span>
            <span />
          </div>

          {lines.map((line, index) => (
            <div
              className={`${GRID_COLS} rounded-xl border border-solid border-slate-200/70 bg-white p-2 shadow-sm shadow-slate-200/40`}
              key={line.key}
            >
              <div className="flex min-w-0 items-center gap-1">
                <Select
                  placeholder="选择原料"
                  value={line.raw ?? undefined}
                  optionList={rawOptions}
                  filter
                  style={{ width: '100%' }}
                  onChange={(value) =>
                    patchLine(line.key, {
                      raw: value ? String(value) : null,
                    })
                  }
                />
                <Button
                  size="small"
                  theme="borderless"
                  style={{ borderRadius: 8, paddingInline: 4 }}
                  onClick={() => openRawModal(line.key)}
                >
                  + 新建
                </Button>
              </div>

              <Select
                placeholder="单位"
                value={line.unit ?? undefined}
                optionList={unitOptions}
                filter
                showClear
                style={{ width: '100%' }}
                onChange={(value) =>
                  patchLine(line.key, {
                    unit: value ? String(value) : null,
                  })
                }
              />

              <InputNumber
                placeholder="用量"
                value={line.size ?? undefined}
                min={0}
                precision={0}
                style={{ width: '100%' }}
                onChange={(value) =>
                  patchLine(line.key, {
                    size: typeof value === 'number' ? value : null,
                  })
                }
              />

              <div className="flex justify-center">
                <Switch
                  size="small"
                  checked={line.is_over}
                  onChange={(checked) =>
                    patchLine(line.key, { is_over: checked })
                  }
                />
              </div>

              <div className="flex justify-end">
                <Button
                  size="small"
                  theme="borderless"
                  type="danger"
                  style={{ borderRadius: 8, paddingInline: 4 }}
                  onClick={() => removeLine(line.key)}
                  aria-label={`删除第 ${index + 1} 行`}
                >
                  删除
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        title="新建原料"
        visible={!!rawModalFor}
        onOk={() => {
          if (rawModalFor) void handleCreateRaw(rawModalFor);
        }}
        onCancel={() => setRawModalFor(null)}
        okText="创建并选中"
        cancelText="取消"
        confirmLoading={rawSubmitting}
        width={380}
        style={{ borderRadius: 20, overflow: 'hidden' }}
      >
        <div className="flex flex-col gap-2 pt-1">
          <label
            className="text-[13px] font-medium text-slate-700"
            htmlFor="new-raw-name"
          >
            原料名称 <span className="text-rose-500">*</span>
          </label>
          <Input
            id="new-raw-name"
            value={rawName}
            placeholder="例如：鸡胸肉"
            maxLength={40}
            onChange={setRawName}
            onEnterPress={() => {
              if (rawModalFor) void handleCreateRaw(rawModalFor);
            }}
          />
        </div>
      </Modal>
    </div>
  );
};

export default BomLinesEditor;
