import { ValidationPipe, type INestApplication } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { EnvironmentVariables } from './env.validation.js'
import { corsOriginDelegate } from './cors.config.js'
import { originCheckMiddleware } from './shared/middlewares/origin-check.middleware.js'

export function configureApp(app: INestApplication): void {
	const config = app.get(ConfigService<EnvironmentVariables, true>)
	const nodeEnv = config.get('NODE_ENV', { infer: true })

	app.enableCors({
		origin: corsOriginDelegate(nodeEnv),
		credentials: true,
		allowedHeaders: ['Content-Type', 'traceparent', 'tracestate'],
	})

	// Defesa em profundidade anti-CSRF (mesmo com SameSite=Strict no cookie).
	app.use(originCheckMiddleware(nodeEnv))

	app.useGlobalPipes(
		new ValidationPipe({
			whitelist: true,
			forbidNonWhitelisted: true,
			transform: true,
		}),
	)
}
