import { describe, expect, it } from 'vitest'
import {
	addAmount,
	amountsEqual,
	formatAmount,
	parseAmount,
	subtractAmount,
} from '../money.js'

describe('helpers de money', () => {
	it('parseia e formata valores', () => {
		expect(parseAmount('10.5')).toBe(10.5)
		expect(formatAmount(10.5)).toBe('10.50')
	})

	it('soma e subtrai strings numéricas', () => {
		expect(addAmount('10.00', '2.50')).toBe('12.50')
		expect(subtractAmount('10.00', '2.50')).toBe('7.50')
	})

	it('compara valores pela escala normalizada', () => {
		expect(amountsEqual('10', '10.00')).toBe(true)
		expect(amountsEqual('10.00', '10.01')).toBe(false)
	})
})
