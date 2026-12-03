import type { MigrationInterface, QueryRunner } from 'typeorm'

/** 1b04965 feat(transactions): detalha operações de transferência e carteira de origem */
export class ExpandTransferOperationsAndSourceWallet1764800005000
	implements MigrationInterface
{
	name = 'ExpandTransferOperationsAndSourceWallet1764800005000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE "transactions" ALTER COLUMN "id" SET DEFAULT uuidv7()`,
		)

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
					WHEN 'transfer' THEN 'transfer_sent'
					ELSE "operation"
				END
			)::"public"."transactions_operation_enum"
		`)

		await queryRunner.query(`
			ALTER TABLE "transactions"
			ADD "source_wallet_id" uuid
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ADD CONSTRAINT "FK_c470ca68ff6fa5989ad8caae618"
			FOREIGN KEY ("source_wallet_id") REFERENCES "wallets"("id")
			ON DELETE SET NULL ON UPDATE NO ACTION
		`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions"
			DROP CONSTRAINT "FK_c470ca68ff6fa5989ad8caae618"
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions" DROP COLUMN "source_wallet_id"
		`)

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
				'transfer',
				'transfer_reversal'
			)
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ALTER COLUMN "operation" TYPE "public"."transactions_operation_enum"
			USING (
				CASE "operation"
					WHEN 'transfer_sent' THEN 'transfer'
					WHEN 'transfer_received' THEN 'transfer'
					ELSE "operation"
				END
			)::"public"."transactions_operation_enum"
		`)

		await queryRunner.query(
			`ALTER TABLE "transactions" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`,
		)
	}
}
