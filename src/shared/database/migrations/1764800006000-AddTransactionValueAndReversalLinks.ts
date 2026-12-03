import type { MigrationInterface, QueryRunner } from 'typeorm'

/** 01f89c7 feat(transactions): adiciona value e vínculos de reversão na entity */
export class AddTransactionValueAndReversalLinks1764800006000
	implements MigrationInterface
{
	name = 'AddTransactionValueAndReversalLinks1764800006000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ADD "value" numeric(18, 2) NOT NULL DEFAULT '0'
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ALTER COLUMN "value" DROP DEFAULT
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ADD "original_transaction_id" uuid
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ADD "related_transaction_id" uuid
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ADD CONSTRAINT "FK_b783fa40c871184d41cc9b4d39c"
			FOREIGN KEY ("original_transaction_id") REFERENCES "transactions"("id")
			ON DELETE SET NULL ON UPDATE NO ACTION
		`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions"
			DROP CONSTRAINT "FK_b783fa40c871184d41cc9b4d39c"
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions" DROP COLUMN "related_transaction_id"
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions" DROP COLUMN "original_transaction_id"
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions" DROP COLUMN "value"
		`)
	}
}
