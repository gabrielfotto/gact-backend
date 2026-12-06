export const CACHE_PROVIDER_PORT = Symbol('CACHE_PROVIDER_PORT')

export interface CacheProviderPort {
	get<T>(key: string): Promise<T | undefined>
	set<T>(key: string, value: T, ttlMs?: number): Promise<void>
	del(key: string): Promise<void>
}
