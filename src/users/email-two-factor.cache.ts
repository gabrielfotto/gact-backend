import { randomBytes } from 'node:crypto'
import type { CacheProviderPort } from '../shared/providers/cache/cache-provider.port.js'
import { verifyPin } from './password-reset.cache.js'

export type EmailTwoFactorCacheEntry = {
	userId?: string
	pinHash: string
	attempts: number
	expiresAt: number
}

export function emailTwoFactorChallengeKey(challengeId: string): string {
	return `email-2fa:challenge:${challengeId}`
}

export function emailTwoFactorEnableKey(userId: string): string {
	return `email-2fa:enable:${userId}`
}

export function emailTwoFactorDisableKey(userId: string): string {
	return `email-2fa:disable:${userId}`
}

export function createChallengeId(): string {
	return randomBytes(32).toString('base64url')
}

export async function applyPinAttempt(
	cache: CacheProviderPort,
	key: string,
	entry: EmailTwoFactorCacheEntry | null | undefined,
	pin: string,
	maxAttempts: number,
	now = Date.now(),
): Promise<boolean> {
	if (!entry || entry.expiresAt <= now) {
		if (entry) {
			await cache.del(key)
		}
		return false
	}

	if (verifyPin(pin, entry.pinHash)) {
		await cache.del(key)
		return true
	}

	const attempts = entry.attempts + 1
	if (attempts >= maxAttempts) {
		await cache.del(key)
		return false
	}

	await cache.set(
		key,
		{ ...entry, attempts } satisfies EmailTwoFactorCacheEntry,
		entry.expiresAt - now,
	)
	return false
}
