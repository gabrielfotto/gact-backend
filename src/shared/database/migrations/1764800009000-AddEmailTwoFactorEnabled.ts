import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AddEmailTwoFactorEnabled1764800009000 implements MigrationInterface {
	name = 'AddEmailTwoFactorEnabled1764800009000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "users"
			ADD "email_two_factor_enabled" boolean NOT NULL DEFAULT false
		`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "users"
			DROP COLUMN "email_two_factor_enabled"
		`)
	}
}
