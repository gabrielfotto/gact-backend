import { Inject, Injectable, type ExecutionContext } from '@nestjs/common'
import {
	AUTHENTICATION_MODULE_OPTIONS,
	AuthenticationError,
	AuthenticationProvider,
	AuthenticationRegistry,
	JwtError,
	JwtVerifier,
	type AuthenticationModuleOptions,
	type JwtClaims,
} from '@nestjs/authentication'
import { AuthCookies, readCookie } from './auth-cookies.js'
import { User } from './users.entity.js'
import { UserRepository } from './users.repository.js'

@Injectable()
export class JwtAuth extends AuthenticationProvider<User, JwtClaims> {
	private readonly verifier: JwtVerifier

	constructor(
		private readonly users: UserRepository,
		private readonly authCookies: AuthCookies,
		registry: AuthenticationRegistry,
		@Inject(AUTHENTICATION_MODULE_OPTIONS)
		options: AuthenticationModuleOptions,
	) {
		super()
		if (!options.accessToken?.key) {
			throw new Error(
				'JwtAuth: configure accessToken.key no AuthenticationModule',
			)
		}
		this.verifier = new JwtVerifier({
			key: options.accessToken.key,
			issuer: options.accessToken.issuer,
			audience: options.accessToken.audience,
			type: options.accessToken.type,
			allowShortSecret: options.accessToken.allowShortSecret,
		})
		registry.registerProvider(this, { order: 1 })
	}

	async authenticate(
		context: ExecutionContext,
	): Promise<{ user: User; session: JwtClaims } | null> {
		const token = readCookie(
			this.header(context, 'cookie'),
			this.authCookies.accessCookieName,
		)
		if (!token) {
			return null
		}

		let claims: JwtClaims
		try {
			claims = await this.verifier.verify(token)
		} catch (error) {
			if (error instanceof JwtError) {
				throw new AuthenticationError(error.message)
			}
			throw error
		}

		const user = await this.validate(claims)
		if (!user) {
			throw new AuthenticationError('unknown subject')
		}

		return { user, session: claims }
	}

	protected validate({ sub }: JwtClaims): Promise<User | null> {
		if (!sub) {
			return Promise.resolve(null)
		}
		return this.users.findById(sub)
	}
}
