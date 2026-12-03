import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AppController } from './app.controller.js'
import { AppService } from './app.service.js'
import { EnvironmentVariables, validateEnv } from './env.validation.js'

@Module({
	imports: [
		ConfigModule.forRoot({
			isGlobal: true,
			validate: validateEnv,
		}),
		TypeOrmModule.forRootAsync({
			inject: [ConfigService],
			useFactory: (config: ConfigService<EnvironmentVariables, true>) => {
				const nodeEnv = config.get('NODE_ENV', { infer: true })
				const synchronize =
					config.get('TYPEORM_SYNCHRONIZE', { infer: true }) ??
					nodeEnv !== 'production'

				return {
					type: 'postgres' as const,
					host: config.get('POSTGRES_HOST', { infer: true }),
					port: config.get('POSTGRES_PORT', { infer: true }),
					username: config.get('POSTGRES_USER', { infer: true }),
					password: config.get('POSTGRES_PASSWORD', { infer: true }),
					database: config.get('POSTGRES_DB', { infer: true }),
					autoLoadEntities: true,
					synchronize,
				}
			},
		}),
	],
	controllers: [AppController],
	providers: [AppService],
})
export class AppModule {}
