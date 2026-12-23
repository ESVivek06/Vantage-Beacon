module.exports = {
  apps: [
    {
      name: 'vb-ml',
      script: '.venv/bin/uvicorn',
      args: 'src.main:app --host 127.0.0.1 --port 8000 --workers 2 --env-file /var/www/vantage-beacon/.env.production',
      cwd: '/var/www/vantage-beacon/apps/ml',
      interpreter: 'none',
      instances: 1,
      exec_mode: 'fork',
      env_production: {
        ENVIRONMENT: 'production',
      },
      error_file: '/var/log/vb/ml-error.log',
      out_file: '/var/log/vb/ml-out.log',
      merge_logs: true,
      restart_delay: 5000,
      max_restarts: 10,
    },
    {
      name: 'vb-api',
      script: './apps/api/dist/index.js',
      cwd: '/var/www/vantage-beacon',
      // --env-file loads .env.production before app code runs; dotenv.config() in
      // index.ts then finds process.env already populated and skips the missing .env.
      node_args: '--env-file /var/www/vantage-beacon/.env.production',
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
      // --env-file ensures server-side env vars (NEXTAUTH_SECRET, API_URL, etc.)
      // are available to Next.js API routes and server components at runtime.
      node_args: '--env-file /var/www/vantage-beacon/.env.production',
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
