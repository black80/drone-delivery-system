import 'dotenv/config';
import { Client } from 'pg';

async function ensureDatabase(): Promise<void> {
  const targetDb = process.env.DB_NAME || 'drone_delivery';
  console.log({process:process.env.DB_USER});
  
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database:'postgres'
  });

  try {
    await client.connect();
    const result = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [targetDb]);
console.log({result});

    if (result.rowCount === 0) {
      await client.query(`CREATE DATABASE "${targetDb}"`);
      console.log(`Database '${targetDb}' created successfully.`);
    } else {
      console.log(`Database '${targetDb}' already exists.`);
    }
  } catch (error) {
    console.error('Failed to ensure database exists:', error);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

ensureDatabase().catch((error) => {
  console.error('Unexpected error while creating database:', error);
  process.exit(1);
});
