const { Pool } = require('pg');

let pool;

function initPool() {
  if (pool) return pool;

  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

  pool.on('error', (err) => {
    console.error('Unexpected PG error', err);
    process.exit(-1);
  });

  return pool;
}

function getPool() {
  if (!pool) {
    throw new Error('Pool not initialized. Call initPool first.');
  }
  return pool;
}

module.exports = { initPool, getPool };

