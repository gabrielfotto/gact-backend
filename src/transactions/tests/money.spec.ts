import { describe, expect, it } from 'vitest'
import {
	addAmount,
	amountsEqual,
	formatAmount,
	hasAtLeast,
	subtractAmount,
	toCents,
} from '../money.js'

describe('helpers de money', () => {
	it('converte e formata valores em centavos', () => {
		expect(toCents('10.5')).toBe(1050n)
		expect(formatAmount('10.5')).toBe('10.50')
		expect(formatAmount('10')).toBe('10.00')
	})

	it('soma e subtrai strings numéricas', () => {
		expect(addAmount('10.00', '2.50')).toBe('12.50')
		expect(subtractAmount('10.00', '2.50')).toBe('7.50')
		expect(subtractAmount('1.00', '2.50')).toBe('-1.50')
	})

	it('compara valores pela escala normalizada', () => {
		expect(amountsEqual('10', '10.00')).toBe(true)
		expect(amountsEqual('10.00', '10.01')).toBe(false)
		expect(hasAtLeast('10.00', '10.00')).toBe(true)
		expect(hasAtLeast('10.00', '10.01')).toBe(false)
	})

	it('não perde centavos em valores grandes', () => {
		expect(addAmount('90071992547409.91', '0.01')).toBe('90071992547409.92')
	})

	it('rejeita valor com mais de 2 casas decimais', () => {
		expect(() => toCents('10.555')).toThrow(/Valor inválido/)
	})
})
