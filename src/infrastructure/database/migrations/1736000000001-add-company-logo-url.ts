import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddCompanyLogoUrl1736000000001 implements MigrationInterface {
  name = 'AddCompanyLogoUrl1736000000001'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "companies" ADD COLUMN IF NOT EXISTS "logo_url" character varying(255)`
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "companies" DROP COLUMN IF EXISTS "logo_url"`)
  }
}
