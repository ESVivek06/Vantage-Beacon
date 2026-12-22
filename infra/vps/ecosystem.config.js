module.exports = {
  apps: [
    {
      name: 'vb-api',
      script: './apps/api/dist/index.js',
      cwd: '/var/www/vantage-beacon',
      instances: 1,
      exec_mode: 'fork',
      env_production: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
      error_file: '/var/log/vb/api-error.log',
      out_file: '/var/log/vb/api-out.log',
      merge_logs: true,
      restart_delay: 3000,
      max_restarts: 10,
    },
    {
      name: 'vb-web',
      // Next.js standalone output: .next/standalone contains server.js nested at apps/web/server.js
      script: './apps/web/.next/standalone/apps/web/server.js',
      cwd: '/var/www/vantage-beacon',
      instances: 1,
      exec_mode: 'fork',
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
        HOSTNAME: '0.0.0.0',
      },
      error_file: '/var/log/vb/web-error.log',
      out_file: '/var/log/vb/web-out.log',
      merge_logs: true,
      restart_delay: 3000,
      max_restarts: 10,
    },
  ],
};
