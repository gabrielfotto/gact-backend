import { ValidationPipe, type INestApplication } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { EnvironmentVariables } from './env.validation.js'
import { corsOriginDelegate } from './cors.config.js'
import { originCheckMiddleware } from './shared/csrf/origin-check.middleware.js'

export function configureApp(app: INestApplication): void {
	const config = app.get(ConfigService<EnvironmentVariables, true>)
	const nodeEnv = config.get('NODE_ENV', { infer: true })

	app.enableCors({
		origin: corsOriginDelegate(nodeEnv),
		credentials: true,
		allowedHeaders: ['Content-Type', 'traceparent', 'tracestate'],
	})

	// Verifica se a origem da requisição é permitida (só no caso de SameSite=None)
	app.use(originCheckMiddleware(nodeEnv))

	app.useGlobalPipes(
		new ValidationPipe({
			whitelist: true,
			forbidNonWhitelisted: true,
			transform: true,
		}),
	)
}
