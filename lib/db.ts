import mysql from 'mysql2/promise';

let pool: mysql.Pool | null = null;

function required(name: string, v: string | undefined): string {
  if (!v || v.trim() === '') {
    console.error(`[DB ENV] ${name} is missing`);
    throw new Error(`Missing required DB env: ${name}`);
  }
  return v;
}

export function getPool(): mysql.Pool {
  if (!pool) {
    const host = required('DB_HOST', process.env.DB_HOST);
    const port = Number(process.env.DB_PORT ?? '3306');
    const user = required('DB_USER', process.env.DB_USER);
    // DB_PASS 우선, 없으면 DB_PASSWORD도 허용
    const password = required('DB_PASS/DB_PASSWORD', process.env.DB_PASS ?? process.env.DB_PASSWORD);
    const database = required('DB_NAME', process.env.DB_NAME);

    pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      // ssl: { ca: process.env.MYSQL_CA ?? '' }, // 필요 시
    });
  }
  return pool;
}
