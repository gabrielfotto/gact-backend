import { Injectable } from '@nestjs/common'
import { PasswordHasher } from '@nestjs/authentication'
import argon2, { type HashOptions as Argon2Options } from 'argon2'

/** OWASP: Argon2id, 19 MiB, 2 iterações, paralelismo 1. */
export const ARGON2ID_OPTIONS = {
	type: argon2.argon2id,
	memoryCost: 19_456,
	timeCost: 2,
	parallelism: 1,
} satisfies Argon2Options

/** Custo baixo só para testes. */
export const ARGON2ID_TEST_OPTIONS = {
	type: argon2.argon2id,
	memoryCost: 4096,
	timeCost: 1,
	parallelism: 1,
} satisfies Argon2Options

const DUMMY_PASSWORD = 'argon2id-dummy-password'

@Injectable()
export class Argon2PasswordHasher {
	private readonly legacy = new PasswordHasher()
	private dummyHash?: Promise<string>

	constructor(private readonly options: Argon2Options = ARGON2ID_OPTIONS) {}

	hash(password: string): Promise<string> {
		return argon2.hash(password, this.options)
	}

	async verify(
		password: string,
		encoded?: string | null,
	): Promise<boolean> {
		if (!encoded) {
			await this.verifyDummy(password)
			return false
		}
		if (encoded.startsWith('$scrypt$')) {
			return this.legacy.verify(password, encoded)
		}
		return argon2.verify(encoded, password)
	}

	needsRehash(encoded: string): boolean {
		if (encoded.startsWith('$scrypt$')) return true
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
