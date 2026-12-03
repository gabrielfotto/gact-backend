import { plainToInstance, Transform, Type } from 'class-transformer'
import {
	IsBoolean,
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

	@IsOptional()
	@Transform(({ value }) => {
		if (value === undefined || value === '') return undefined
		if (value === true || value === 'true') return true
		if (value === false || value === 'false') return false
		return value
	})
	@IsBoolean()
	TYPEORM_SYNCHRONIZE?: boolean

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
