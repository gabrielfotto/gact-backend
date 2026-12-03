import { Injectable } from '@nestjs/common'
import {
	AuthenticationRegistry,
	JwtBearerProvider,
	type JwtClaims,
} from '@nestjs/authentication'
import { InjectRepository } from '@nestjs/typeorm'
import { type Repository } from 'typeorm'
import { User } from './users.entity.js'

@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
	constructor(
		@InjectRepository(User)
		private readonly users: Repository<User>,
		registry: AuthenticationRegistry,
	) {
		super()
		registry.registerProvider(this, { order: 1 })
	}

	protected validate({ sub }: JwtClaims): Promise<User | null> {
		if (!sub) {
			return Promise.resolve(null)
		}
		return this.users.findOne({
			where: { id: sub },
			select: { id: true, name: true, email: true, createdAt: true, updatedAt: true },
		})
	}
}
