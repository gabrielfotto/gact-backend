import { CACHE_MANAGER } from '@nestjs/cache-manager'
import { Inject, Injectable } from '@nestjs/common'
import type { Cache } from 'cache-manager'
import type { CacheProviderPort } from '../cache-provider.port.js'

@Injectable()
export class MemoryCacheAdapter implements CacheProviderPort {
	constructor(
		@Inject(CACHE_MANAGER)
		private readonly cache: Cache,
	) {}

	async get<T>(key: string): Promise<T | undefined> {
		const value = await this.cache.get<T>(key)
		return value === null ? undefined : value
	}

	async set<T>(key: string, value: T, ttlMs?: number): Promise<void> {
		await this.cache.set(key, value, ttlMs)
	}

	async del(key: string): Promise<void> {
		await this.cache.del(key)
	}
}
