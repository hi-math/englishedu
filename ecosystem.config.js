/* eslint-env node */

module.exports = {
  apps: [
    {
      name: "next-web",

      // 🔴 여기 반드시 cho로 맞춰야 함
      cwd: "/home/ubuntu/cho",

      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",

      exec_mode: "fork",
      instances: 1,

      autorestart: true,
      watch: false,
      max_restarts: 10,
      max_memory_restart: "512M",
      merge_logs: true,

      env: {
        NODE_ENV: "production",
        PORT: "3000",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
};
