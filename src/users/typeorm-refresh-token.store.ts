import { Injectable } from '@nestjs/common'
import {
	AuthenticationStorage,
	type RefreshTokenRecord,
	type RefreshTokenStore,
} from '@nestjs/authentication'
import { DataSource, IsNull } from 'typeorm'
import { RefreshTokenEntity } from './refresh-token.entity.js'

/** Campos opcionais do pacote vêm ausentes (`undefined`), nunca `null`. */
type WithoutNulls<T> = {
	[K in keyof T as null extends T[K] ? never : K]: T[K]
} & {
	[K in keyof T as null extends T[K] ? K : never]?: Exclude<T[K], null>
}

function withoutNulls<T extends object>(row: T): WithoutNulls<T> {
	return Object.fromEntries(
		Object.entries(row).filter(([, value]) => value !== null),
	) as WithoutNulls<T>
}

/**
 * Persistência de refresh tokens no Postgres via TypeORM.
 * `markRefreshTokenUsed` e as revogações são writes condicionais/atômicos
 * (contrato de `@nestjs/authentication`).
 */
@Injectable()
export class TypeOrmRefreshTokenStore implements RefreshTokenStore {
	constructor(
		private readonly dataSource: DataSource,
		storage: AuthenticationStorage,
	) {
		storage.registerSource({ refreshTokens: this })
	}

	private get manager() {
		return this.dataSource.manager
	}

	async getRefreshToken(
		id: string,
	): Promise<RefreshTokenRecord | undefined> {
		const row = await this.manager.findOneBy(RefreshTokenEntity, { id })
		if (!row) {
			return undefined
		}
		const { revoked: _, claims, ...rest } = row
		return withoutNulls({
			...rest,
			claims: claims as Record<string, unknown> | null,
		})
	}

	async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
		await this.manager.insert(RefreshTokenEntity, {
			id: record.id,
			familyId: record.familyId,
			userId: record.userId,
			createdAt: record.createdAt,
			expiresAt: record.expiresAt,
			familyExpiresAt: record.familyExpiresAt,
			usedAt: record.usedAt ?? null,
			claims: record.claims ?? null,
		})
		// Sweep de famílias expiradas, com lock em ordem de id (evita deadlock com revoke).
		const expired = this.manager
			.createQueryBuilder(RefreshTokenEntity, 'expired')
			.select('expired.id')
			.where('expired.familyExpiresAt <= :at', { at: record.createdAt })
			.orderBy('expired.id')
			.setLock('pessimistic_write')
		await this.manager
			.createQueryBuilder()
			.delete()
			.from(RefreshTokenEntity)
			.where(`id IN (${expired.getQuery()})`, expired.getParameters())
			.execute()
	}

	async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
		const { affected } = await this.manager.update(
			RefreshTokenEntity,
			{ id, usedAt: IsNull() },
			{ usedAt: at },
		)
		return affected === 1
	}

	async revokeRefreshTokenFamily(familyId: string): Promise<void> {
		await this.revokeRefreshTokens('familyId', familyId)
	}

	isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
		return this.manager.existsBy(RefreshTokenEntity, {
			familyId,
			revoked: true,
		})
	}

	async revokeUserRefreshTokens(userId: string): Promise<void> {
		await this.revokeRefreshTokens('userId', userId)
	}

	/**
	 * Trava linhas em ordem de id antes do UPDATE: dois refreshes em paralelo
	 * que revogam a mesma família não devem deadlockar.
	 */
	private async revokeRefreshTokens(
		column: 'familyId' | 'userId',
		value: string,
	): Promise<void> {
		const locked = this.manager
			.createQueryBuilder(RefreshTokenEntity, 'locked')
			.select('locked.id')
			.where(`locked.${column} = :value`, { value })
			.orderBy('locked.id')
			.setLock('pessimistic_write')
		await this.manager
			.createQueryBuilder()
			.update(RefreshTokenEntity)
			.set({ revoked: true })
			.where(`id IN (${locked.getQuery()})`, locked.getParameters())
			.execute()
	}
}
