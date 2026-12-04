import { hasAtLeast } from '../transactions/money.js'

export class WalletModel {
	userId: string
	balance: string

	constructor(data: Partial<WalletModel>) {
		Object.assign(this, data)
	}

	hasEnoughBalance(amount: string): boolean {
		return hasAtLeast(this.balance, amount)
	}
}
