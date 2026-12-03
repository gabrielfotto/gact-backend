import type { MigrationInterface, QueryRunner } from 'typeorm'

/** 91056d9 feat(db): usa uuidv7() do Postgres nos ids de User e Wallet */
export class UseUuidv7ForUserAndWalletIds1764800004000
	implements MigrationInterface
{
	name = 'UseUuidv7ForUserAndWalletIds1764800004000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT uuidv7()`,
		)
		await queryRunner.query(
			`ALTER TABLE "wallets" ALTER COLUMN "id" SET DEFAULT uuidv7()`,
		)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE "wallets" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`,
		)
		await queryRunner.query(
			`ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`,
		)
	}
}
