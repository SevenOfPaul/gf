import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
    output: 'export',
  // Semi UI 发布的是 ESM + CJS 双格式，交给 Next 参与编译更稳
  transpilePackages: ['@douyinfe/semi-ui', '@douyinfe/semi-icons', '@douyinfe/semi-foundation'],
};

export default nextConfig;
