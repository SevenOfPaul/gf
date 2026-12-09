import { useEffect, useRef, useState } from 'react';
import { Toast } from '@douyinfe/semi-ui';
import { getPicUrls, uploadPic } from '../lib/picApi';

interface ImagePickerProps {
  /** pic 表记录 id */
  value: string | null;
  onChange: (picId: string | null) => void;
  /** 预览框边长 */
  size?: number;
  label?: string;
}

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });

const ImagePicker = ({
  value,
  onChange,
  size = 104,
  label = '图片',
}: ImagePickerProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  /** 记录刚上传完成的 pic id，避免回库拉取覆盖本地预览 */
  const justUploadedRef = useRef<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // 已有图片：按 pic id 从库里取 data url 展示
  useEffect(() => {
    if (!value) {
      setPreview(null);
      return;
    }

    // 刚上传的图已有本地预览，跳过回库
    if (justUploadedRef.current === value) {
      justUploadedRef.current = null;
      return;
    }

    let cancelled = false;
    setPreview(null);
    getPicUrls([value])
      .then((map) => {
        if (!cancelled) setPreview(map.get(value) ?? null);
      })
      .catch(() => {
        if (!cancelled) setPreview(null);
      });

    return () => {
      cancelled = true;
    };
  }, [value]);

  const handlePick = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);

    // 先本地预览，体感更快（上传仍在后台进行）
    void readAsDataUrl(file)
      .then(setPreview)
      .catch(() => undefined);

    try {
      const picId = await uploadPic(file);
      justUploadedRef.current = picId;
      onChange(picId);
      Toast.success('图片已上传');
    } catch (error) {
      // 失败原因既要弹提示，也留一份在控制台方便排查
      // eslint-disable-next-line no-console
      console.error('[ImagePicker] 上传失败：', error);
      setPreview(null);
      Toast.error({
        content: error instanceof Error ? error.message : '上传失败',
        duration: 6,
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-medium text-slate-700">{label}</span>

      <div className="flex items-center gap-3">
        {/* 用 label 包住 input：点击整块区域都能唤起文件选择，不依赖 JS click */}
        <label
          className={`group relative grid shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-solid border-slate-300 bg-slate-50 text-slate-400 transition hover:border-amber-300 hover:bg-amber-50/60 ${
            uploading ? 'cursor-progress' : 'cursor-pointer'
          }`}
          style={{ width: size, height: size }}
        >
          {preview ? (
            <img
              src={preview}
              alt="预览"
              className="pointer-events-none h-full w-full object-cover"
            />
          ) : (
            <span className="pointer-events-none flex flex-col items-center gap-1 text-[12px]">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>
              {uploading ? '上传中…' : '选择图片'}
            </span>
          )}

          {uploading && (
            <span className="pointer-events-none absolute inset-0 grid place-items-center bg-white/70 text-[12px] text-slate-500">
              上传中…
            </span>
          )}

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            disabled={uploading}
            className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
            onChange={(event) => void handlePick(event.target.files?.[0])}
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] leading-relaxed text-slate-400">
            支持 JPG / PNG / WebP
            <br />
            自动压缩至长边 800px
          </span>
          {value && (
            <button
              type="button"
              className="w-fit rounded-lg px-2 py-0.5 text-[12px] text-rose-500 transition hover:bg-rose-50"
              onClick={() => {
                onChange(null);
                setPreview(null);
              }}
            >
              移除图片
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ImagePicker;
