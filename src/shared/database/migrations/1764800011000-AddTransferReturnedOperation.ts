import type { MigrationInterface, QueryRunner } from 'typeorm'

/** Adiciona transfer_returned para devolução iniciada pela conta destino. */
export class AddTransferReturnedOperation1764800011000
	implements MigrationInterface
{
	name = 'AddTransferReturnedOperation1764800011000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ALTER COLUMN "operation" TYPE text
			USING "operation"::text
		`)
		await queryRunner.query(`DROP TYPE "public"."transactions_operation_enum"`)
		await queryRunner.query(`
			CREATE TYPE "public"."transactions_operation_enum" AS ENUM(
				'deposited',
				'deposit_reversed',
				'transfer_sent',
				'transfer_received',
				'transfer_reversed',
				'transfer_returned'
			)
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ALTER COLUMN "operation" TYPE "public"."transactions_operation_enum"
			USING "operation"::"public"."transactions_operation_enum"
		`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ALTER COLUMN "operation" TYPE text
			USING "operation"::text
		`)
		await queryRunner.query(`DROP TYPE "public"."transactions_operation_enum"`)
		await queryRunner.query(`
			CREATE TYPE "public"."transactions_operation_enum" AS ENUM(
				'deposited',
				'deposit_reversed',
				'transfer_sent',
				'transfer_received',
				'transfer_reversed'
			)
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ALTER COLUMN "operation" TYPE "public"."transactions_operation_enum"
			USING "operation"::"public"."transactions_operation_enum"
		`)
	}
}
