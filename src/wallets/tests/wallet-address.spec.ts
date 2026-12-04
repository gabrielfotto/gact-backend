import { describe, expect, it } from 'vitest'
import {
	generateWalletAddress,
	normalizeWalletAddress,
	WALLET_ADDRESS_LENGTH,
} from '../wallet-address.js'

describe('wallet-address', () => {
	it('gera endereço em maiúsculas com tamanho e alfabeto esperados', () => {
		const address = generateWalletAddress()
		expect(address).toHaveLength(WALLET_ADDRESS_LENGTH)
		expect(address).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]+$/)
	})

	it('normaliza endereços de destino', () => {
		expect(normalizeWalletAddress(' 7k2m9xqh ')).toBe('7K2M9XQH')
	})
})
