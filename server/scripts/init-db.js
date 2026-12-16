import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { config } from '../config.js';

async function initDatabase() {
  const database = config.db.database;
  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error('MYSQL_DATABASE may only contain letters, numbers and underscores.');
  }

  const connection = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    ssl: config.db.ssl,
    multipleStatements: true
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`
    );
    await connection.query(`USE \`${database}\``);

    const [existingTables] = await connection.query(
      `SELECT TABLE_NAME FROM information_schema.tables WHERE table_schema = ?`,
      [database]
    );
    if (existingTables.length) {
      const names = existingTables.map((row) => row.TABLE_NAME);
      if (!names.includes('app_meta')) {
        throw new Error(
          `The database "${database}" already contains tables that were not created by TRIP WEAVER. ` +
            'Choose an empty database or set MYSQL_DATABASE to a different name.'
        );
      }

      const [versionRows] = await connection.query(
        `SELECT meta_value FROM app_meta WHERE meta_key = 'schema_version'`
      );
      if (versionRows.length && versionRows[0].meta_value !== '1') {
        throw new Error(
          `The database "${database}" uses schema version ${versionRows[0].meta_value}, ` +
            'which this version of TRIP WEAVER does not support.'
        );
      }
    }

    const schemaPath = path.join(config.sqlDir, 'schema.sql');
    const schema = await fs.readFile(schemaPath, 'utf8');
    await connection.query(schema);

    console.log(`[db] schema ready in ${config.db.host}:${config.db.port}/${database}`);
  } finally {
    await connection.end();
  }
}

initDatabase().catch((error) => {
  console.error(`[db] ${error.message}`);
  process.exitCode = 1;
});
