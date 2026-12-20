'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { neon } = require('@neondatabase/serverless');

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.');
  const sql = neon(process.env.DATABASE_URL);
  const migrationPath = path.join(__dirname, '..', 'db', 'migrations', '001_accounts.sql');
  const statements = fs.readFileSync(migrationPath, 'utf8')
    .split(/;\s*(?:\r?\n|$)/)
    .map(statement => statement.trim())
    .filter(Boolean);

  for (const statement of statements) await sql.query(statement);
  console.log('Greyline account schema is ready.');
}

main().catch(error => {
  console.error('Greyline database migration failed:', error.code || error.name || 'unknown error');
  process.exitCode = 1;
});
