import { PasswordHasher } from '@nestjs/authentication'
import { describe, expect, it } from 'vitest'
import {
	ARGON2ID_OPTIONS,
	ARGON2ID_TEST_OPTIONS,
	Argon2PasswordHasher,
} from '../argon2-password-hasher.js'

const PASSWORD = 'SecurePass1!'

describe('Argon2PasswordHasher', () => {
	const hasher = new Argon2PasswordHasher(ARGON2ID_TEST_OPTIONS)

	it('gera e confere um hash argon2id', async () => {
		const encoded = await hasher.hash(PASSWORD)

		expect(encoded.startsWith('$argon2id$')).toBe(true)
		await expect(hasher.verify(PASSWORD, encoded)).resolves.toBe(true)
		await expect(hasher.verify('OutraSenha1!', encoded)).resolves.toBe(false)
		expect(hasher.needsRehash(encoded)).toBe(false)
	})

	it('pede rehash quando os parâmetros são mais fracos', async () => {
		const encoded = await hasher.hash(PASSWORD)
		const production = new Argon2PasswordHasher(ARGON2ID_OPTIONS)

		expect(production.needsRehash(encoded)).toBe(true)
	})

	it('aceita hash scrypt legado e marca para rehash', async () => {
		const legacy = await new PasswordHasher({ logN: 10 }).hash(PASSWORD)

		expect(legacy.startsWith('$scrypt$')).toBe(true)
		await expect(hasher.verify(PASSWORD, legacy)).resolves.toBe(true)
		await expect(hasher.verify('OutraSenha1!', legacy)).resolves.toBe(false)
		expect(hasher.needsRehash(legacy)).toBe(true)
	})

	it('rejeita senha ausente depois de um verify dummy', async () => {
		await expect(hasher.verify(PASSWORD, undefined)).resolves.toBe(false)
		await expect(hasher.verify(PASSWORD, null)).resolves.toBe(false)
	})
})
