import { describe, expect, it } from 'vitest'
import { WalletModel } from '../wallets.model.js'

describe('WalletModel', () => {
	it('hasEnoughBalance é true quando o saldo cobre o valor', () => {
		const wallet = new WalletModel({ userId: 'user-1', balance: '100.00' })
		expect(wallet.hasEnoughBalance('40.00')).toBe(true)
		expect(wallet.hasEnoughBalance('100')).toBe(true)
	})

	it('hasEnoughBalance é false quando o saldo é insuficiente', () => {
		const wallet = new WalletModel({ userId: 'user-1', balance: '10.00' })
		expect(wallet.hasEnoughBalance('10.01')).toBe(false)
		expect(wallet.hasEnoughBalance('50.00')).toBe(false)
	})
})
