import { Injectable } from '@nestjs/common'
import {
	AuthenticationRegistry,
	JwtBearerProvider,
	type JwtClaims,
} from '@nestjs/authentication'
import { User } from './users.entity.js'
import { UserRepository } from './users.repository.js'

@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
	constructor(
		private readonly users: UserRepository,
		registry: AuthenticationRegistry,
	) {
		super()
		registry.registerProvider(this, { order: 1 })
	}

	protected validate({ sub }: JwtClaims): Promise<User | null> {
		if (!sub) {
			return Promise.resolve(null)
		}
		return this.users.findById(sub)
	}
}
