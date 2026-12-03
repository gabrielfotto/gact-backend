import type { MigrationInterface, QueryRunner } from 'typeorm'

/** Alinha os valores de operation ao passado (evento já ocorrido). */
export class RenameOperationsToPastTense1764800008000
	implements MigrationInterface
{
	name = 'RenameOperationsToPastTense1764800008000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ALTER COLUMN "operation" TYPE text
			USING "operation"::text
		`)
		await queryRunner.query(
			`DROP TYPE "public"."transactions_operation_enum"`,
		)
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
			USING (
				CASE "operation"
					WHEN 'deposit' THEN 'deposited'
					WHEN 'deposit_reversal' THEN 'deposit_reversed'
					WHEN 'transfer_reversal' THEN 'transfer_reversed'
					ELSE "operation"
				END
			)::"public"."transactions_operation_enum"
		`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ALTER COLUMN "operation" TYPE text
			USING "operation"::text
		`)
		await queryRunner.query(
			`DROP TYPE "public"."transactions_operation_enum"`,
		)
		await queryRunner.query(`
			CREATE TYPE "public"."transactions_operation_enum" AS ENUM(
				'deposit',
				'deposit_reversal',
				'transfer_sent',
				'transfer_received',
				'transfer_reversal'
			)
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ALTER COLUMN "operation" TYPE "public"."transactions_operation_enum"
			USING (
				CASE "operation"
					WHEN 'deposited' THEN 'deposit'
					WHEN 'deposit_reversed' THEN 'deposit_reversal'
					WHEN 'transfer_reversed' THEN 'transfer_reversal'
					ELSE "operation"
				END
			)::"public"."transactions_operation_enum"
		`)
	}
}
