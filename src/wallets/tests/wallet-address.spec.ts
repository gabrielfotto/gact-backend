import { describe, expect, it } from 'vitest'
import {
	generateWalletAddress,
	normalizeWalletAddress,
	WALLET_ADDRESS_LENGTH,
} from '../wallet-address.js'

describe('wallet-address', () => {
	it('generates an uppercase address with the expected length and alphabet', () => {
		const address = generateWalletAddress()
		expect(address).toHaveLength(WALLET_ADDRESS_LENGTH)
		expect(address).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]+$/)
	})

	it('normalizes destination addresses', () => {
		expect(normalizeWalletAddress(' 7k2m9xqh ')).toBe('7K2M9XQH')
	})
})
