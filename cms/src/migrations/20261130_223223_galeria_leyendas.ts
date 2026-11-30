import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

/**
 * LAS FOTOS DE SU TRABAJO, CON LEYENDA. "Fotos de su trabajo" era una lista
 * de archivos; ahora es una lista de fotos, cada una con su título ("Qué se
 * ve") y su leyenda. En la ficha van en una tira que se desliza de lado.
 *
 * Las fotos que ya hubiera se llevan a la lista nueva, en el mismo orden y
 * sin leyenda, en lo publicado y en las versiones guardadas. Bajando, vuelven
 * a la lista de archivos (las leyendas se pierden).
 *
 * El titular de la sección, "Su trabajo", pasa a "Su *trabajo*" (fino +
 * grueso, como los demás titulares; antes iba a pincel). Solo si sigue
 * siendo el texto de partida: si el cliente lo había cambiado, se respeta.
 */
const TITULO_ANTES = 'Su trabajo'
const TITULO_AHORA = 'Su *trabajo*'

async function cambiarTitulo(db: MigrateUpArgs['db'], de: string, a: string) {
  await db.run(sql`UPDATE \`sitio\` SET \`ficha_titulo_galeria\` = ${a} WHERE \`ficha_titulo_galeria\` = ${de}`)
  await db.run(
    sql`UPDATE \`_sitio_v\` SET \`version_ficha_titulo_galeria\` = ${a} WHERE \`version_ficha_titulo_galeria\` = ${de}`,
  )
}

/** Un id como los que pone Payload a cada fila de una lista (24 cifras hexadecimales). */
const idNuevo = sql`lower(hex(randomblob(12)))`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`emprendedores_galeria\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`foto_id\` integer,
  	\`titulo\` text,
  	\`texto\` text,
  	FOREIGN KEY (\`foto_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`emprendedores\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`emprendedores_galeria_order_idx\` ON \`emprendedores_galeria\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_galeria_parent_id_idx\` ON \`emprendedores_galeria\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_galeria_foto_idx\` ON \`emprendedores_galeria\` (\`foto_id\`);`)
  await db.run(sql`CREATE TABLE \`_emprendedores_v_version_galeria\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`foto_id\` integer,
  	\`titulo\` text,
  	\`texto\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`foto_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_emprendedores_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_galeria_order_idx\` ON \`_emprendedores_v_version_galeria\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_galeria_parent_id_idx\` ON \`_emprendedores_v_version_galeria\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_galeria_foto_idx\` ON \`_emprendedores_v_version_galeria\` (\`foto_id\`);`)

  // Las fotos que ya había, a la lista nueva.
  await db.run(sql`INSERT INTO \`emprendedores_galeria\` (\`_order\`, \`_parent_id\`, \`id\`, \`foto_id\`)
    SELECT \`order\`, \`parent_id\`, ${idNuevo}, \`medios_id\` FROM \`emprendedores_rels\`
    WHERE \`path\` = 'galeria' AND \`medios_id\` IS NOT NULL;`)
  await db.run(sql`INSERT INTO \`_emprendedores_v_version_galeria\` (\`_order\`, \`_parent_id\`, \`foto_id\`, \`_uuid\`)
    SELECT \`order\`, \`parent_id\`, \`medios_id\`, ${idNuevo} FROM \`_emprendedores_v_rels\`
    WHERE \`path\` = 'version.galeria' AND \`medios_id\` IS NOT NULL;`)
  await db.run(sql`DELETE FROM \`emprendedores_rels\` WHERE \`path\` = 'galeria';`)
  await db.run(sql`DELETE FROM \`_emprendedores_v_rels\` WHERE \`path\` = 'version.galeria';`)
  await cambiarTitulo(db, TITULO_ANTES, TITULO_AHORA)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await cambiarTitulo(db, TITULO_AHORA, TITULO_ANTES)
  await db.run(sql`INSERT INTO \`emprendedores_rels\` (\`order\`, \`parent_id\`, \`path\`, \`medios_id\`)
    SELECT \`_order\`, \`_parent_id\`, 'galeria', \`foto_id\` FROM \`emprendedores_galeria\` WHERE \`foto_id\` IS NOT NULL;`)
  await db.run(sql`INSERT INTO \`_emprendedores_v_rels\` (\`order\`, \`parent_id\`, \`path\`, \`medios_id\`)
    SELECT \`_order\`, \`_parent_id\`, 'version.galeria', \`foto_id\` FROM \`_emprendedores_v_version_galeria\` WHERE \`foto_id\` IS NOT NULL;`)
  await db.run(sql`DROP TABLE \`emprendedores_galeria\`;`)
  await db.run(sql`DROP TABLE \`_emprendedores_v_version_galeria\`;`)
}
