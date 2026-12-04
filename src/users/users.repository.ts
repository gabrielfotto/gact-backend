import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { type EntityManager, type Repository } from 'typeorm'
import { User } from './users.entity.js'

@Injectable()
export class UserRepository {
	constructor(
		@InjectRepository(User)
		private readonly users: Repository<User>,
	) {}

	insert(
		manager: EntityManager,
		data: { name: string; email: string; passwordHash: string },
	): Promise<User> {
		const users = manager.getRepository(User)
		return users.save(users.create(data))
	}

	findById(id: string): Promise<User | null> {
		return this.users.findOne({
			where: { id },
			select: {
				id: true,
				name: true,
				email: true,
				emailTwoFactorEnabled: true,
				createdAt: true,
				updatedAt: true,
			},
		})
	}

	findByEmail(email: string): Promise<User | null> {
		return this.users.findOne({
			where: { email },
			select: { id: true, email: true },
		})
	}

	findByEmailWithPasswordHash(email: string): Promise<User | null> {
		return this.users.findOne({
			where: { email },
			select: {
				id: true,
				name: true,
				email: true,
				passwordHash: true,
				emailTwoFactorEnabled: true,
				createdAt: true,
				updatedAt: true,
			},
		})
	}

	findByIdWithPasswordHash(id: string): Promise<User | null> {
		return this.users.findOne({
			where: { id },
			select: {
				id: true,
				name: true,
				email: true,
				passwordHash: true,
				emailTwoFactorEnabled: true,
			},
		})
	}

	async setEmailTwoFactorEnabled(
		id: string,
		enabled: boolean,
	): Promise<void> {
		await this.users.update({ id }, { emailTwoFactorEnabled: enabled })
	}

	async updatePasswordHashById(
		id: string,
		passwordHash: string,
	): Promise<void> {
		await this.users.update({ id }, { passwordHash })
	}

	async updatePasswordHashByEmail(
		email: string,
		passwordHash: string,
	): Promise<number> {
		const result = await this.users.update({ email }, { passwordHash })
		return result.affected ?? 0
	}
}
