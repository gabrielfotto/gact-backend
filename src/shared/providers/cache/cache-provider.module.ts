import { CacheModule } from '@nestjs/cache-manager'
import { Module } from '@nestjs/common'
import { CACHE_PROVIDER_PORT } from './cache-provider.port.js'
import { MemoryCacheAdapter } from './memory/index.js'

@Module({
	imports: [CacheModule.register()],
	providers: [
		{
			provide: CACHE_PROVIDER_PORT,
			useClass: MemoryCacheAdapter,
		},
	],
	exports: [CACHE_PROVIDER_PORT],
})
export class CacheProviderModule {}
