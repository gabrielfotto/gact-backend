import type { MigrationInterface, QueryRunner } from 'typeorm'

/** 81bd307 feat(users): implementa cadastro, autenticação e recuperação de senha */
export class CreateUsersTable1764800001000 implements MigrationInterface {
	name = 'CreateUsersTable1764800001000'

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TABLE "users" (
				"id" uuid NOT NULL DEFAULT gen_random_uuid(),
				"name" character varying NOT NULL,
				"email" character varying NOT NULL,
				"password_hash" character varying NOT NULL,
				"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
				"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
				CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"),
				CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
			)
		`)
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE "users"`)
	}
}
