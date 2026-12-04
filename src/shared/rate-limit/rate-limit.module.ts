import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'

@Module({
	imports: [
		ThrottlerModule.forRoot({
			throttlers: [{ name: 'default', ttl: 60_000, limit: 100 }],
			getTracker: (req) =>
				req.user ? `user:${req.user.id}` : `ip:${req.ip}`,
		}),
	],
	providers: [
		ThrottlerGuard,
		{ provide: APP_GUARD, useExisting: ThrottlerGuard },
	],
})
export class RateLimitModule {}
