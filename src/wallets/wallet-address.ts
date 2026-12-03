import { randomInt } from 'node:crypto'

/** Crockford-like alphabet without 0/O/1/I for easier sharing. */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export const WALLET_ADDRESS_LENGTH = 8

export function generateWalletAddress(
	length = WALLET_ADDRESS_LENGTH,
): string {
	let address = ''
	for (let i = 0; i < length; i++) {
		address += ALPHABET[randomInt(ALPHABET.length)]
	}
	return address
}

export function normalizeWalletAddress(address: string): string {
	return address.trim().toUpperCase()
}
