// Lapisan MySQL (mysql2/promise). Semua query memakai placeholder `?` (anti SQL injection).
import mysql from 'mysql2/promise';
import { dbConfig } from './dbconfig.js';

let pool;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      ...dbConfig(),
      waitForConnections: true,
      connectionLimit: 10,
      timezone: '+07:00', // WIB: "hari ini" untuk mitra & pembeli konsisten
      decimalNumbers: true,
      dateStrings: ['DATE'], // kolom DATE → 'YYYY-MM-DD' (tanpa pergeseran zona waktu)
      multipleStatements: false,
    });
    pool.on('connection', (c) => c.query("SET time_zone = '+07:00'"));
  }
  return pool;
}

export async function query(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}
export const one = async (sql, params) => (await query(sql, params))[0] || null;

// Transaksi: `fn(conn)` memakai conn.query; commit otomatis, rollback jika melempar error.
export async function tx(fn) {
  const conn = await getPool().getConnection();
  const run = async (sql, params = []) => (await conn.query(sql, params))[0];
  try {
    await conn.beginTransaction();
    const out = await fn({ query: run, one: async (s, p) => (await run(s, p))[0] || null });
    await conn.commit();
    return out;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export async function closePool() { if (pool) { await pool.end(); pool = undefined; } }
