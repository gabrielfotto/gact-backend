import { plainToInstance, Type } from 'class-transformer'
import {
	IsIn,
	IsInt,
	IsOptional,
	IsString,
	Min,
	MinLength,
	validateSync,
} from 'class-validator'

export class EnvironmentVariables {
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	PORT = 3000

	@IsOptional()
	@IsIn(['development', 'production', 'test'])
	NODE_ENV: 'development' | 'production' | 'test' = 'development'

	@IsString()
	POSTGRES_HOST!: string

	@Type(() => Number)
	@IsInt()
	POSTGRES_PORT!: number

	@IsString()
	POSTGRES_USER!: string

	@IsString()
	POSTGRES_PASSWORD!: string

	@IsString()
	POSTGRES_DB!: string

	/** HS256 exige ≥32 bytes; usado pelo AuthenticationModule, não no hash de senha. */
	@IsString()
	@MinLength(32)
	ACCESS_TOKEN_KEY!: string

	@IsOptional()
	@IsString()
	ACCESS_TOKEN_TTL = '15m'

	@IsOptional()
	@IsString()
	REFRESH_TOKEN_TTL = '30d'

	@IsOptional()
	@IsString()
	REFRESH_TOKEN_ABSOLUTE_TTL = '90d'

	@IsString()
	AWS_REGION!: string

	@IsString()
	AWS_SES_ACCESS_KEY_ID!: string

	@IsString()
	AWS_SES_SECRET_ACCESS_KEY!: string

	@IsString()
	SES_FROM_EMAIL!: string

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	PASSWORD_RESET_PIN_TTL_MS = 600_000

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(4)
	PASSWORD_RESET_PIN_LENGTH = 6

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	PASSWORD_RESET_MAX_ATTEMPTS = 5

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	EMAIL_2FA_PIN_TTL_MS = 600_000

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(4)
	EMAIL_2FA_PIN_LENGTH = 6

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	EMAIL_2FA_MAX_ATTEMPTS = 5

	/** Preenchidas por `npx @nestjs/observe link`. Só usadas com NODE_ENV=production. */
	@IsOptional()
	@IsString()
	OBSERVE_APP_KEY = ''

	@IsOptional()
	@IsString()
	OBSERVE_APP_SECRET = ''
}

export function validateEnv(config: Record<string, unknown>) {
	const validated = plainToInstance(EnvironmentVariables, config, {
		enableImplicitConversion: true,
	})
	const errors = validateSync(validated, {
		skipMissingProperties: false,
		whitelist: true,
		forbidNonWhitelisted: false,
	})
	if (errors.length > 0) {
		const messages = errors
			.map(error => Object.values(error.constraints ?? {}).join(', '))
			.join('; ')
		throw new Error(`Variáveis de ambiente inválidas: ${messages}`)
	}
	return validated
}
