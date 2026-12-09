'use client';

import { useEffect, useState } from 'react';

/**
 * 首帧渲染时返回 false，挂载后才变 true。
 * localStorage / zustand persist 的数据只在客户端存在，
 * 用它把「依赖本地缓存的内容」推迟到挂载后再渲染，避免 SSR 水合不一致。
 */
export const useMounted = () => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted;
};

/** 输入框防抖：返回延迟后的值 */
export const useDebounced = <T,>(value: T, delay = 300) => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
};
