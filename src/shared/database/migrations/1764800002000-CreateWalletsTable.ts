import type { MigrationInterface, QueryRunner } from 'typeorm'

/** cf82035 feat(wallets): implementa entity Wallet vinculada ao usuário */
export class CreateWalletsTable1764800002000 implements MigrationInterface {
	name = 'CreateWalletsTable1764800002000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TABLE "wallets" (
				"id" uuid NOT NULL DEFAULT gen_random_uuid(),
				"balance" numeric(18, 2) NOT NULL DEFAULT '0',
				"address_id" character varying NOT NULL,
				"user_id" uuid NOT NULL,
				"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
				"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
				CONSTRAINT "UQ_3a18c7efcc288f65339a2c14838" UNIQUE ("address_id"),
				CONSTRAINT "UQ_92558c08091598f7a4439586cda" UNIQUE ("user_id"),
				CONSTRAINT "REL_92558c08091598f7a4439586cd" UNIQUE ("user_id"),
				CONSTRAINT "PK_8402e5df5a30a229380e83e4f7e" PRIMARY KEY ("id")
			)
		`)
		await queryRunner.query(`
			ALTER TABLE "wallets"
			ADD CONSTRAINT "FK_92558c08091598f7a4439586cda"
			FOREIGN KEY ("user_id") REFERENCES "users"("id")
			ON DELETE CASCADE ON UPDATE NO ACTION
		`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE "wallets" DROP CONSTRAINT "FK_92558c08091598f7a4439586cda"
		`)
		await queryRunner.query(`DROP TABLE "wallets"`)
	}
}
