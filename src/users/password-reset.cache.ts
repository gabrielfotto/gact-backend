import { createHash, randomInt, timingSafeEqual } from 'node:crypto'

export type PasswordResetCacheEntry = {
	pinHash: string
	attempts: number
}

export function passwordResetCacheKey(email: string): string {
	return `password-reset:${email}`
}

export function generateNumericPin(length: number): string {
	const max = 10 ** length
	return String(randomInt(0, max)).padStart(length, '0')
}

export function hashPin(pin: string): string {
	return createHash('sha256').update(pin).digest('hex')
}

export function verifyPin(pin: string, pinHash: string): boolean {
	const actual = Buffer.from(hashPin(pin), 'hex')
	const expected = Buffer.from(pinHash, 'hex')
	if (actual.length !== expected.length) {
		return false
	}
	return timingSafeEqual(actual, expected)
}
