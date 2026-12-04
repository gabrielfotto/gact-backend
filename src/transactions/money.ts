const AMOUNT_PATTERN = /^(-?)(\d+)(?:\.(\d{1,2}))?$/

/** Converte um valor decimal (até 2 casas) em centavos inteiros. */
export function toCents(value: string): bigint {
	const match = AMOUNT_PATTERN.exec(value.trim())
	if (!match) {
		throw new Error(`Valor inválido: ${value}`)
	}

	const sign = match[1] === '-' ? -1n : 1n
	const whole = BigInt(match[2]!)
	const fraction = (match[3] ?? '').padEnd(2, '0')
	return sign * (whole * 100n + BigInt(fraction))
}

function fromCents(cents: bigint): string {
	const negative = cents < 0n
	const absolute = negative ? -cents : cents
	const whole = absolute / 100n
	const fraction = (absolute % 100n).toString().padStart(2, '0')
	return `${negative ? '-' : ''}${whole.toString()}.${fraction}`
}

/** Formata um valor como string numeric(18,2). */
export function formatAmount(value: string): string {
	return fromCents(toCents(value))
}

export function addAmount(balance: string, value: string): string {
	return fromCents(toCents(balance) + toCents(value))
}

export function subtractAmount(balance: string, value: string): string {
	return fromCents(toCents(balance) - toCents(value))
}

export function amountsEqual(a: string, b: string): boolean {
	return toCents(a) === toCents(b)
}

export function hasAtLeast(balance: string, amount: string): boolean {
	return toCents(balance) >= toCents(amount)
}
