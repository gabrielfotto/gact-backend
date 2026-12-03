import { describe, expect, it } from 'vitest'
import {
	addAmount,
	amountsEqual,
	formatAmount,
	parseAmount,
	subtractAmount,
} from '../money.js'

describe('money helpers', () => {
	it('parses and formats amounts', () => {
		expect(parseAmount('10.5')).toBe(10.5)
		expect(formatAmount(10.5)).toBe('10.50')
	})

	it('adds and subtracts numeric strings', () => {
		expect(addAmount('10.00', '2.50')).toBe('12.50')
		expect(subtractAmount('10.00', '2.50')).toBe('7.50')
	})

	it('compares amounts by normalized scale', () => {
		expect(amountsEqual('10', '10.00')).toBe(true)
		expect(amountsEqual('10.00', '10.01')).toBe(false)
	})
})
