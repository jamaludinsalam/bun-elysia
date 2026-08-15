import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddChecklistTemplate1736000000002 implements MigrationInterface {
  name = 'AddChecklistTemplate1736000000002'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "checklist_templates" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "company_id" uuid NOT NULL,
        "name" character varying(150) NOT NULL,
        "code" character varying(50),
        "is_default" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_checklist_templates" PRIMARY KEY ("id")
      )`
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_checklist_templates_company" ON "checklist_templates" ("company_id")`
    )
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_checklist_templates_company_name" ON "checklist_templates" ("company_id", "name")`
    )

    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "checklist_template_items" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "template_id" uuid NOT NULL,
        "label" character varying(150) NOT NULL,
        "sort_order" integer NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_checklist_template_items" PRIMARY KEY ("id")
      )`
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_checklist_template_items_template" ON "checklist_template_items" ("template_id")`
    )

    await queryRunner.query(
      `ALTER TABLE "checklist_items" ADD COLUMN IF NOT EXISTS "template_item_id" uuid`
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "checklist_items" DROP COLUMN IF EXISTS "template_item_id"`)
    await queryRunner.query(`DROP TABLE IF EXISTS "checklist_template_items"`)
    await queryRunner.query(`DROP TABLE IF EXISTS "checklist_templates"`)
  }
}