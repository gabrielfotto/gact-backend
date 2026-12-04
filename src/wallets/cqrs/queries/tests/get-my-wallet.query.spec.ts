import { NotFoundException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
	GetMyWalletHandler,
	GetMyWalletQuery,
} from '../get-my-wallet.query.js'

describe('GetMyWalletHandler', () => {
	const wallets = {
		findOneByUserId: vi.fn(),
	}

	let handler: GetMyWalletHandler

	beforeEach(() => {
		vi.clearAllMocks()
		handler = new GetMyWalletHandler(wallets as never)
	})

	it('devolve a carteira do usuário', async () => {
		const createdAt = new Date('2026-01-01T00:00:00.000Z')
		wallets.findOneByUserId.mockResolvedValue({
			id: 'wallet-1',
			balance: '42.50',
			addressId: '7K2M9XQH',
			userId: 'user-1',
			createdAt,
		})

		await expect(
			handler.execute(new GetMyWalletQuery('user-1')),
		).resolves.toEqual({
			id: 'wallet-1',
			balance: '42.50',
			addressId: '7K2M9XQH',
			userId: 'user-1',
			createdAt,
		})
		expect(wallets.findOneByUserId).toHaveBeenCalledWith('user-1')
	})

	it('rejeita quando a carteira não existe', async () => {
		wallets.findOneByUserId.mockResolvedValue(null)

		await expect(
			handler.execute(new GetMyWalletQuery('missing')),
		).rejects.toBeInstanceOf(NotFoundException)
	})
})
