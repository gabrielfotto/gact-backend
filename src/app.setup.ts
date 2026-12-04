import { ValidationPipe, type INestApplication } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { EnvironmentVariables } from './env.validation.js'
import { corsOriginDelegate } from './cors.config.js'

export function configureApp(app: INestApplication): void {
	const config = app.get(ConfigService<EnvironmentVariables, true>)
	const nodeEnv = config.get('NODE_ENV', { infer: true })

	app.enableCors({
		origin: corsOriginDelegate(nodeEnv),
		allowedHeaders: [
			'Content-Type',
			'Authorization',
			'traceparent',
			'tracestate',
		],
	})

	app.useGlobalPipes(
		new ValidationPipe({
			whitelist: true,
			forbidNonWhitelisted: true,
			transform: true,
		}),
	)
}
