import { Module } from '@nestjs/common'
import { EMAIL_PROVIDER_PORT } from './email-provider.port.js'
import { SesEmailAdapter } from './ses/index.js'

@Module({
	providers: [
		{
			provide: EMAIL_PROVIDER_PORT,
			useClass: SesEmailAdapter,
		},
	],
	exports: [EMAIL_PROVIDER_PORT],
})
export class EmailProviderModule {}
