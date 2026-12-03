const { Pool } = require('pg');
require('dotenv').config();

const rejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.DB_SSL === 'false'
      ? false
      : {
          rejectUnauthorized,
          ...(process.env.DB_SSL_CA ? { ca: process.env.DB_SSL_CA } : {}),
        },
  family: 4, // Принудительный IPv4 для совместимости с облачным пулером
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  statement_timeout: 10000,
});

pool.on('connect', () => {
  if (process.env.NODE_ENV !== 'test') {
    console.log('Успешное подключение к PostgreSQL');
  }
});

pool.on('error', (err) => {
  console.error('Ошибка в пуле PostgreSQL:', err.message);
});

module.exports = pool;
