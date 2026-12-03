export class WalletModel {
	userId: string
	balance: number

	constructor(data: Partial<WalletModel>) {
		Object.assign(this, data)
	}

	hasEnoughBalance(amount: number): boolean {
		return this.balance >= amount
	}
}
