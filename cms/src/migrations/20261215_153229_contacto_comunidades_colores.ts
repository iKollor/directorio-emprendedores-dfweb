import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`emprendedores_redes\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`red\` text,
  	\`enlace\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`emprendedores\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`emprendedores_redes_order_idx\` ON \`emprendedores_redes\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_redes_parent_id_idx\` ON \`emprendedores_redes\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_emprendedores_v_version_redes\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`red\` text,
  	\`enlace\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_emprendedores_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_redes_order_idx\` ON \`_emprendedores_v_version_redes\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_redes_parent_id_idx\` ON \`_emprendedores_v_version_redes\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`comunidades\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nombre\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`comunidades_nombre_idx\` ON \`comunidades\` (\`nombre\`);`)
  await db.run(sql`CREATE INDEX \`comunidades_updated_at_idx\` ON \`comunidades\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`comunidades_created_at_idx\` ON \`comunidades\` (\`created_at\`);`)
  await db.run(sql`ALTER TABLE \`emprendedores\` ADD \`contacto_whatsapp\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`emprendedores\` ADD \`contacto_llamadas\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`emprendedores\` ADD \`correo\` text;`)
  await db.run(sql`ALTER TABLE \`emprendedores\` ADD \`comunidad_id\` integer REFERENCES comunidades(id);`)
  await db.run(sql`CREATE INDEX \`emprendedores_comunidad_idx\` ON \`emprendedores\` (\`comunidad_id\`);`)
  // Las comunidades eran una lista fija ("Sabanilla", "Los Lojas"): pasan a
  // ser filas de su colección y cada persona apunta a la suya. Se copian
  // antes de borrar la columna vieja.
  await db.run(sql`INSERT OR IGNORE INTO \`comunidades\` (\`nombre\`) VALUES ('Sabanilla'), ('Los Lojas');`)
  await db.run(
    sql`INSERT OR IGNORE INTO \`comunidades\` (\`nombre\`) SELECT DISTINCT trim(\`comunidad\`) FROM \`emprendedores\` WHERE trim(coalesce(\`comunidad\`, '')) <> '';`,
  )
  await db.run(
    sql`INSERT OR IGNORE INTO \`comunidades\` (\`nombre\`) SELECT DISTINCT trim(\`version_comunidad\`) FROM \`_emprendedores_v\` WHERE trim(coalesce(\`version_comunidad\`, '')) <> '';`,
  )
  await db.run(
    sql`UPDATE \`emprendedores\` SET \`comunidad_id\` = (SELECT \`id\` FROM \`comunidades\` WHERE \`nombre\` = trim(\`emprendedores\`.\`comunidad\`));`,
  )
  await db.run(sql`ALTER TABLE \`emprendedores\` DROP COLUMN \`comunidad\`;`)
  await db.run(sql`ALTER TABLE \`_emprendedores_v\` ADD \`version_contacto_whatsapp\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`_emprendedores_v\` ADD \`version_contacto_llamadas\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`_emprendedores_v\` ADD \`version_correo\` text;`)
  await db.run(sql`ALTER TABLE \`_emprendedores_v\` ADD \`version_comunidad_id\` integer REFERENCES comunidades(id);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_comunidad_idx\` ON \`_emprendedores_v\` (\`version_comunidad_id\`);`)
  await db.run(
    sql`UPDATE \`_emprendedores_v\` SET \`version_comunidad_id\` = (SELECT \`id\` FROM \`comunidades\` WHERE \`nombre\` = trim(\`_emprendedores_v\`.\`version_comunidad\`));`,
  )
  await db.run(sql`ALTER TABLE \`_emprendedores_v\` DROP COLUMN \`version_comunidad\`;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`comunidades_id\` integer REFERENCES comunidades(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_comunidades_id_idx\` ON \`payload_locked_documents_rels\` (\`comunidades_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`emprendedores_redes\`;`)
  await db.run(sql`DROP TABLE \`_emprendedores_v_version_redes\`;`)
  await db.run(sql`DROP TABLE \`comunidades\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_emprendedores\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_order\` text,
  	\`nombre\` text,
  	\`nombre_publico\` text,
  	\`ficha_pendiente\` integer DEFAULT false,
  	\`categoria_id\` integer,
  	\`oficio\` text,
  	\`descripcion\` text,
  	\`telefono\` text,
  	\`mensaje_whatsapp\` text,
  	\`foto_id\` integer,
  	\`video_id\` integer,
  	\`comunidad\` text,
  	\`slug\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`_status\` text DEFAULT 'draft',
  	FOREIGN KEY (\`categoria_id\`) REFERENCES \`categorias\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`foto_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`video_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new_emprendedores\`("id", "_order", "nombre", "nombre_publico", "ficha_pendiente", "categoria_id", "oficio", "descripcion", "telefono", "mensaje_whatsapp", "foto_id", "video_id", "comunidad", "slug", "updated_at", "created_at", "_status") SELECT "id", "_order", "nombre", "nombre_publico", "ficha_pendiente", "categoria_id", "oficio", "descripcion", "telefono", "mensaje_whatsapp", "foto_id", "video_id", "comunidad", "slug", "updated_at", "created_at", "_status" FROM \`emprendedores\`;`)
  await db.run(sql`DROP TABLE \`emprendedores\`;`)
  await db.run(sql`ALTER TABLE \`__new_emprendedores\` RENAME TO \`emprendedores\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`emprendedores__order_idx\` ON \`emprendedores\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_categoria_idx\` ON \`emprendedores\` (\`categoria_id\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_foto_idx\` ON \`emprendedores\` (\`foto_id\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_video_idx\` ON \`emprendedores\` (\`video_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`emprendedores_slug_idx\` ON \`emprendedores\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_updated_at_idx\` ON \`emprendedores\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores_created_at_idx\` ON \`emprendedores\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`emprendedores__status_idx\` ON \`emprendedores\` (\`_status\`);`)
  await db.run(sql`CREATE TABLE \`__new__emprendedores_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version__order\` text,
  	\`version_nombre\` text,
  	\`version_nombre_publico\` text,
  	\`version_ficha_pendiente\` integer DEFAULT false,
  	\`version_categoria_id\` integer,
  	\`version_oficio\` text,
  	\`version_descripcion\` text,
  	\`version_telefono\` text,
  	\`version_mensaje_whatsapp\` text,
  	\`version_foto_id\` integer,
  	\`version_video_id\` integer,
  	\`version_comunidad\` text,
  	\`version_slug\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version__status\` text DEFAULT 'draft',
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`latest\` integer,
  	\`autosave\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`emprendedores\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_categoria_id\`) REFERENCES \`categorias\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_foto_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_video_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new__emprendedores_v\`("id", "parent_id", "version__order", "version_nombre", "version_nombre_publico", "version_ficha_pendiente", "version_categoria_id", "version_oficio", "version_descripcion", "version_telefono", "version_mensaje_whatsapp", "version_foto_id", "version_video_id", "version_comunidad", "version_slug", "version_updated_at", "version_created_at", "version__status", "created_at", "updated_at", "latest", "autosave") SELECT "id", "parent_id", "version__order", "version_nombre", "version_nombre_publico", "version_ficha_pendiente", "version_categoria_id", "version_oficio", "version_descripcion", "version_telefono", "version_mensaje_whatsapp", "version_foto_id", "version_video_id", "version_comunidad", "version_slug", "version_updated_at", "version_created_at", "version__status", "created_at", "updated_at", "latest", "autosave" FROM \`_emprendedores_v\`;`)
  await db.run(sql`DROP TABLE \`_emprendedores_v\`;`)
  await db.run(sql`ALTER TABLE \`__new__emprendedores_v\` RENAME TO \`_emprendedores_v\`;`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_parent_idx\` ON \`_emprendedores_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version__order_idx\` ON \`_emprendedores_v\` (\`version__order\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_categoria_idx\` ON \`_emprendedores_v\` (\`version_categoria_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_foto_idx\` ON \`_emprendedores_v\` (\`version_foto_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_video_idx\` ON \`_emprendedores_v\` (\`version_video_id\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_slug_idx\` ON \`_emprendedores_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_updated_at_idx\` ON \`_emprendedores_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version_created_at_idx\` ON \`_emprendedores_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_version_version__status_idx\` ON \`_emprendedores_v\` (\`version__status\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_created_at_idx\` ON \`_emprendedores_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_updated_at_idx\` ON \`_emprendedores_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_latest_idx\` ON \`_emprendedores_v\` (\`latest\`);`)
  await db.run(sql`CREATE INDEX \`_emprendedores_v_autosave_idx\` ON \`_emprendedores_v\` (\`autosave\`);`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`emprendedores_id\` integer,
  	\`categorias_id\` integer,
  	\`medios_id\` integer,
  	\`usuarios_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`emprendedores_id\`) REFERENCES \`emprendedores\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categorias_id\`) REFERENCES \`categorias\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`medios_id\`) REFERENCES \`medios\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`usuarios_id\`) REFERENCES \`usuarios\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "emprendedores_id", "categorias_id", "medios_id", "usuarios_id") SELECT "id", "order", "parent_id", "path", "emprendedores_id", "categorias_id", "medios_id", "usuarios_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_emprendedores_id_idx\` ON \`payload_locked_documents_rels\` (\`emprendedores_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_categorias_id_idx\` ON \`payload_locked_documents_rels\` (\`categorias_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_medios_id_idx\` ON \`payload_locked_documents_rels\` (\`medios_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_usuarios_id_idx\` ON \`payload_locked_documents_rels\` (\`usuarios_id\`);`)
}
