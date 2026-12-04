import { hasAtLeast } from '../transactions/money.js'

export class WalletDomain {
	userId: string
	balance: string

	constructor(data: Partial<WalletDomain>) {
		Object.assign(this, data)
	}

	hasEnoughBalance(amount: string): boolean {
		return hasAtLeast(this.balance, amount)
	}
}
