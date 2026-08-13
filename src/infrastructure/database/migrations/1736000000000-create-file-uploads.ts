// src/infrastructure/database/migrations/1736000000000-create-file-uploads.ts
import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateFileUploads1736000000000 implements MigrationInterface {
  name = 'CreateFileUploads1736000000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "file_uploads" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "object_key" text NOT NULL,
        "bucket" character varying(100) NOT NULL,
        "original_filename" text NOT NULL,
        "content_type" character varying(100) NOT NULL,
        "size_bytes" bigint,
        "uploadable_type" character varying(50) NOT NULL,
        "uploadable_id" uuid NOT NULL,
        "status" character varying(30) NOT NULL DEFAULT 'pending_confirmation',
        "uploaded_by" uuid,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_file_uploads" PRIMARY KEY ("id")
      )
    `)

    await queryRunner.query(
      `CREATE INDEX "IDX_file_uploads_uploadable" ON "file_uploads" ("uploadable_type", "uploadable_id")`
    )
    await queryRunner.query(
      `CREATE INDEX "IDX_file_uploads_status_created" ON "file_uploads" ("status", "created_at")`
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "file_uploads"`)
  }
}