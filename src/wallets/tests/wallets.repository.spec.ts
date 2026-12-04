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
		repository = new WalletRepository(wallets as never)
	})

	it('findIdByUserId seleciona apenas o id da carteira', async () => {
		wallets.findOne.mockResolvedValue({ id: 'wallet-1' })

		await expect(repository.findIdByUserId('user-1')).resolves.toEqual({
			id: 'wallet-1',
		})
		expect(wallets.findOne).toHaveBeenCalledWith({
			where: { userId: 'user-1' },
			select: { id: true },
		})
	})

	it('findByUserId e findByAddressId delegam ao repo do manager', async () => {
		wallets.findOne
			.mockResolvedValueOnce({ id: 'wallet-1', userId: 'user-1' })
			.mockResolvedValueOnce({ id: 'wallet-2', addressId: '7K2M9XQH' })

		await expect(
			repository.findByUserId(manager as never, 'user-1'),
		).resolves.toMatchObject({ id: 'wallet-1' })
		await expect(
			repository.findByAddressId(manager as never, '7K2M9XQH'),
		).resolves.toMatchObject({ id: 'wallet-2' })
		expect(wallets.findOne).toHaveBeenNthCalledWith(1, {
			where: { userId: 'user-1' },
		})
		expect(wallets.findOne).toHaveBeenNthCalledWith(2, {
			where: { addressId: '7K2M9XQH' },
		})
	})

	it('lockByUserId aplica pessimistic_write', async () => {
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

	it('lockById aplica pessimistic_write por id', async () => {
		const qb = {
			setLock: vi.fn().mockReturnThis(),
			where: vi.fn().mockReturnThis(),
			getOne: vi.fn().mockResolvedValue({ id: 'wallet-1' }),
		}
		wallets.createQueryBuilder.mockReturnValue(qb)

		const result = await repository.lockById(manager as never, 'wallet-1')

		expect(qb.setLock).toHaveBeenCalledWith('pessimistic_write')
		expect(qb.where).toHaveBeenCalledWith('wallet.id = :id', {
			id: 'wallet-1',
		})
		expect(result).toEqual({ id: 'wallet-1' })
	})

	it('updateBalance atualiza o saldo da carteira', async () => {
		wallets.update.mockResolvedValue({ affected: 1 })

		await repository.updateBalance(manager as never, 'wallet-1', '42.00')

		expect(wallets.update).toHaveBeenCalledWith(
			{ id: 'wallet-1' },
			{ balance: '42.00' },
		)
	})

	it('retenta createWithUniqueAddress em colisão de address_id', async () => {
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

	it('relança erro após esgotar as retentativas de colisão de endereço', async () => {
		const collision = new QueryFailedError('INSERT', [], {
			code: '23505',
			constraint: 'UQ_wallets_address_id',
			detail: 'Key (address_id)=(AAAAAAA2) already exists.',
		} as Error)
		wallets.save.mockRejectedValue(collision)

		await expect(
			repository.createWithUniqueAddress(manager as never, 'user-1'),
		).rejects.toBe(collision)
		expect(wallets.save).toHaveBeenCalledTimes(5)
	})
})
