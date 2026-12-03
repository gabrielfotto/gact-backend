import type { MigrationInterface, QueryRunner } from 'typeorm'

/** c4cb098 feat(transactions): adiciona entity, módulo e relação com Wallet */
export class CreateTransactionsTable1764800003000 implements MigrationInterface {
	name = 'CreateTransactionsTable1764800003000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TYPE "public"."transactions_status_enum" AS ENUM('pending', 'success')
		`)
		await queryRunner.query(`
			CREATE TYPE "public"."transactions_operation_enum" AS ENUM(
				'deposit',
				'deposit_reversal',
				'transfer',
				'transfer_reversal'
			)
		`)
		await queryRunner.query(`
			CREATE TABLE "transactions" (
				"id" uuid NOT NULL DEFAULT gen_random_uuid(),
				"status" "public"."transactions_status_enum" NOT NULL,
				"operation" "public"."transactions_operation_enum" NOT NULL,
				"balance_before" numeric(18, 2) NOT NULL,
				"balance_after" numeric(18, 2) NOT NULL,
				"wallet_id" uuid NOT NULL,
				"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
				"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
				CONSTRAINT "PK_a219afd8dd77ed80f5a862f1db9" PRIMARY KEY ("id")
			)
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			ADD CONSTRAINT "FK_0b171330be0cb621f8d73b87a9e"
			FOREIGN KEY ("wallet_id") REFERENCES "wallets"("id")
			ON DELETE CASCADE ON UPDATE NO ACTION
		`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions" DROP CONSTRAINT "FK_0b171330be0cb621f8d73b87a9e"
		`)
		await queryRunner.query(`DROP TABLE "transactions"`)
		await queryRunner.query(
			`DROP TYPE "public"."transactions_operation_enum"`,
		)
		await queryRunner.query(`DROP TYPE "public"."transactions_status_enum"`)
	}
}
