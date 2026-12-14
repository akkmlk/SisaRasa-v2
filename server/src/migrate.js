import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { dbConfig } from './dbconfig.js';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));

export async function migrate() {
  const cfg = dbConfig();
  const name = cfg.database;
  if (!/^[A-Za-z0-9_]{1,64}$/.test(name)) throw new Error('DB_NAME hanya boleh huruf, angka, dan underscore.');
  const { database, ...serverCfg } = cfg;
  const conn = await mysql.createConnection({ ...serverCfg, multipleStatements: true });
  try {
    // Buat database bila belum ada (cukup butuh hak CREATE pada user MySQL yang dipakai).
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${name}\``);
    await conn.query(fs.readFileSync(path.join(dir, '..', 'db', 'schema.sql'), 'utf8'));
    // Migrasi kolom role lama ('Mahasiswa', 'Masyarakat Umum', 'Calon Mitra') ke ('Konsumen', 'Mitra') secara idempoten.
    const [cols] = await conn.query(
      `SELECT COLUMN_TYPE AS ct FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND COLUMN_NAME = 'role'`,
      [name],
    );
    if (cols[0] && cols[0].ct !== "enum('Konsumen','Mitra')") {
      await conn.query(`ALTER TABLE users MODIFY COLUMN role VARCHAR(30) NOT NULL DEFAULT 'Konsumen'`);
      await conn.query(
        `UPDATE users u LEFT JOIN partners pt ON pt.owner_user_id = u.id
         SET u.role = CASE WHEN u.role IN ('Mitra', 'Calon Mitra') OR pt.id IS NOT NULL THEN 'Mitra' ELSE 'Konsumen' END`,
      );
      await conn.query(`ALTER TABLE users MODIFY COLUMN role ENUM('Konsumen','Mitra') NOT NULL DEFAULT 'Konsumen'`);
    }
    // Pastikan invarian 1 akun = 1 peran: akun memiliki role 'Mitra' jika dan hanya jika memiliki baris di `partners`.
    await conn.query(
      `UPDATE users u LEFT JOIN partners pt ON pt.owner_user_id = u.id
       SET u.role = IF(pt.id IS NOT NULL, 'Mitra', 'Konsumen')
       WHERE u.role <> IF(pt.id IS NOT NULL, 'Mitra', 'Konsumen')`,
    );
  } finally { await conn.end(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrate().then(() => console.log('Migrasi selesai.')).catch((e) => { console.error('Migrasi gagal:', e.message); process.exit(1); });
}
