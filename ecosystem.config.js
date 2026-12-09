module.exports = {
  apps: [
    {
      name: 'gf',
      // 用 next 自带的 bin 启动生产服务（需先 npm run build）
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3221',
      cwd: __dirname,
      autorestart: true,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
