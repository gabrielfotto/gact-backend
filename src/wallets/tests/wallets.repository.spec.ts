import { QueryFailedError } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Wallet } from '../wallets.entity.js'
import { WalletRepository } from '../wallets.repository.js'

describe('WalletRepository', () => {
	const wallets = {
		create: vi.fn(),
		save: vi.fn(),
		findOne: vi.fn(),
		update: vi.fn(),
		createQueryBuilder: vi.fn(),
	}

	const manager = {
		getRepository: vi.fn(() => wallets),
	}

	let repository: WalletRepository

	beforeEach(() => {
		vi.clearAllMocks()
		wallets.create.mockImplementation((value: Partial<Wallet>) => value)
		repository = new WalletRepository({} as never)
	})

	it('lockByUserId applies pessimistic_write', async () => {
		const qb = {
			setLock: vi.fn().mockReturnThis(),
			where: vi.fn().mockReturnThis(),
			getOne: vi.fn().mockResolvedValue({ id: 'wallet-1' }),
		}
		wallets.createQueryBuilder.mockReturnValue(qb)

		const result = await repository.lockByUserId(manager as never, 'user-1')

		expect(qb.setLock).toHaveBeenCalledWith('pessimistic_write')
		expect(qb.where).toHaveBeenCalledWith('wallet.user_id = :userId', {
			userId: 'user-1',
		})
		expect(result).toEqual({ id: 'wallet-1' })
	})

	it('retries createWithUniqueAddress on address_id collision', async () => {
		wallets.save
			.mockRejectedValueOnce(
				new QueryFailedError('INSERT', [], {
					code: '23505',
					constraint: 'UQ_wallets_address_id',
					detail: 'Key (address_id)=(AAAAAAA2) already exists.',
				} as Error),
			)
			.mockResolvedValueOnce({
				id: 'wallet-1',
				userId: 'user-1',
				addressId: '7K2M9XQH',
				balance: '0.00',
			})

		await expect(
			repository.createWithUniqueAddress(manager as never, 'user-1'),
		).resolves.toMatchObject({ id: 'wallet-1', userId: 'user-1' })
		expect(wallets.save).toHaveBeenCalledTimes(2)
	})
})
