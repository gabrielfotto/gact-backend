import { Injectable } from '@nestjs/common'
import argon2, { type HashOptions as Argon2Options } from 'argon2'

export const ARGON2ID_OPTIONS = {
	type: argon2.argon2id,
	memoryCost: 19_456,
	timeCost: 2,
	parallelism: 1,
} satisfies Argon2Options

/** Custo baixo só para os testes. */
export const ARGON2ID_TEST_OPTIONS = {
	type: argon2.argon2id,
	memoryCost: 4096,
	timeCost: 1,
	parallelism: 1,
} satisfies Argon2Options

// Só para gerar um hash falso, mesmo com email que não existe.
const DUMMY_PASSWORD = 'argon2id-dummy-password'

@Injectable()
export class Argon2PasswordHasher {
	private dummyHash?: Promise<string>

	constructor(private readonly options: Argon2Options = ARGON2ID_OPTIONS) {}

	hash(password: string): Promise<string> {
		return argon2.hash(password, this.options)
	}

	async verify(password: string, encoded?: string | null): Promise<boolean> {
		if (!encoded) {
			await this.verifyDummy(password)
			return false
		}
		return argon2.verify(encoded, password)
	}

	needsRehash(encoded: string): boolean {
		return argon2.needsRehash(encoded, {
			memoryCost: this.options.memoryCost,
			timeCost: this.options.timeCost,
			parallelism: this.options.parallelism,
		})
	}

	private async verifyDummy(password: string): Promise<void> {
		this.dummyHash ??= this.hash(DUMMY_PASSWORD)
		await argon2.verify(await this.dummyHash, password)
	}
}
