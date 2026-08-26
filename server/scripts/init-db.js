import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = Number(process.env.DB_PORT) || 3306;
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'edumanage';

  console.log(`Connecting to MySQL at ${host}:${port} as ${user} ...`);
  const conn = await mysql.createConnection({ host, port, user, password });

  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  console.log(`Database "${database}" is ready`);
  await conn.changeUser({ database });

  if (process.argv.includes('--reset')) {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of [
      'schedule_students',
      'schedules',
      'classrooms',
      'evaluations',
      'student_courses',
      'students',
      'leads',
      'courses',
      'role_permissions',
      'sys_dict',
      'users',
      'institutions',
    ]) {
      await conn.query(`DROP TABLE IF EXISTS \`${table}\``);
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    console.log('Old tables dropped (--reset)');
  }

  const runSqlFile = async (fileName, label) => {
    const filePath = path.join(__dirname, '..', 'db', fileName);
    const content = fs.readFileSync(filePath, 'utf8');
    for (const statement of content.split(';')) {
      const sql = statement.trim();
      if (sql) await conn.query(sql);
    }
    console.log(`${label} ready`);
  };

  await runSqlFile('schema.sql', 'Tables');
  await runSqlFile('seed.sql', 'Institutions / dict / courses');

  const demoUsers = [
    { id: 1, username: 'admin', password: 'admin123', name: '超级管理员', role: 'super_admin', institutionId: null },
    { id: 2, username: 'principal', password: '123456', name: '王校长', role: 'principal', institutionId: 1 },
    { id: 3, username: 'sales', password: '123456', name: '销售小李', role: 'sales', institutionId: 1 },
    { id: 4, username: 'teacher', password: '123456', name: '张老师', role: 'teacher', institutionId: 1 },
  ];
  for (const u of demoUsers) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await conn.execute(
      `INSERT INTO users (id, username, password, name, role, institution_id, status)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE password = VALUES(password), name = VALUES(name), role = VALUES(role), institution_id = VALUES(institution_id), status = 1`,
      [u.id, u.username, passwordHash, u.name, u.role, u.institutionId],
    );
  }
  console.log('Demo accounts ready');

  await runSqlFile('seed-demo.sql', 'Demo students / leads / evaluations');

  await conn.end();
  console.log('Done.');
}

main().catch((err) => {
  console.error('init-db failed:', err.message);
  process.exit(1);
});
