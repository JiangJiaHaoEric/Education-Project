import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`API server running at http://localhost:${config.port}`);
});

(async () => {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log('MySQL connection OK');
  } catch (err) {
    console.warn('MySQL connection failed:', err.message);
    console.warn('请确认 MySQL 已启动，并检查 server/.env 配置，然后运行: pnpm init-db');
  }
})();

process.on('SIGTERM', () => server.close(() => process.exit(0)));
