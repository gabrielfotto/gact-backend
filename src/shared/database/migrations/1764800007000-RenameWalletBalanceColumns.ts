import type { MigrationInterface, QueryRunner } from 'typeorm'

/** 2ec5f52 refactor(transactions): prefixa saldos com wallet e normaliza addressId */
export class RenameWalletBalanceColumns1764800007000
	implements MigrationInterface
{
	name = 'RenameWalletBalanceColumns1764800007000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions"
			RENAME COLUMN "balance_before" TO "wallet_balance_before"
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			RENAME COLUMN "balance_after" TO "wallet_balance_after"
		`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "transactions"
			RENAME COLUMN "wallet_balance_before" TO "balance_before"
		`)
		await queryRunner.query(`
			ALTER TABLE "transactions"
			RENAME COLUMN "wallet_balance_after" TO "balance_after"
		`)
	}
}
