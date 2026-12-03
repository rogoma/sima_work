require("dotenv").config({ path: require("path").resolve(__dirname, "../../.env") });
const pool = require("./pool");

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`
      INSERT INTO estados (id, nombre)
      VALUES (7, 'Completar Carga')
      ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre
    `);
    // Si estados.id es SERIAL, sincronizar la secuencia para que no choque con el id 7
    await client.query(`
      SELECT setval(seq, GREATEST((SELECT MAX(id) FROM estados), 1))
      FROM (SELECT pg_get_serial_sequence('estados', 'id') AS seq) s
      WHERE seq IS NOT NULL
    `);
    await client.query("COMMIT");
    console.log("✅ Migración 007: estado 7 'Completar Carga' agregado a estados.");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("❌ Error en migración:", err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
