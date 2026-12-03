/** Parse Postgres numeric / decimal input into a finite number. */
export function parseAmount(value: string | number): number {
	const amount = typeof value === 'number' ? value : Number(value)
	if (!Number.isFinite(amount)) {
		throw new Error(`Valor inválido: ${value}`)
	}
	return amount
}

/** Format an amount as numeric(18,2) string. */
export function formatAmount(value: number): string {
	return value.toFixed(2)
}

export function addAmount(balance: string, value: string): string {
	return formatAmount(parseAmount(balance) + parseAmount(value))
}

export function subtractAmount(balance: string, value: string): string {
	return formatAmount(parseAmount(balance) - parseAmount(value))
}

export function amountsEqual(a: string, b: string): boolean {
	return formatAmount(parseAmount(a)) === formatAmount(parseAmount(b))
}
