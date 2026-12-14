// Konfigurasi koneksi MySQL dari environment.
export function dbConfig() {
  const cfg = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME || 'sisarasa',
    charset: 'utf8mb4',
  };
  // Produksi: pakai TLS (DB_SSL=true). Dev lokal tanpa TLS dengan akun caching_sha2_password
  // memerlukan DB_ALLOW_PUBLIC_KEY=true — jangan dipakai lewat jaringan yang tidak tepercaya.
  if (process.env.DB_SSL === 'true') cfg.ssl = { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' };
  if (process.env.DB_ALLOW_PUBLIC_KEY === 'true') cfg.allowPublicKeyRetrieval = true;
  return cfg;
}
