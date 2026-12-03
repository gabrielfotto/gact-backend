import { Logger, NotFoundException } from '@nestjs/common'
import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs'
import { InjectRepository } from '@nestjs/typeorm'
import { type Repository } from 'typeorm'
import { UserResponseDto } from '../../dtos/index.js'
import { User } from '../../users.entity.js'

export class GetUserQuery {
	constructor(public readonly id: string) {}
}

@QueryHandler(GetUserQuery)
export class GetUserHandler
	implements IQueryHandler<GetUserQuery, UserResponseDto>
{
	private readonly logger = new Logger(GetUserHandler.name)

	constructor(
		@InjectRepository(User)
		private readonly users: Repository<User>,
	) {}

	async execute(query: GetUserQuery): Promise<UserResponseDto> {
		this.logger.log('Fetching user', { userId: query.id })

		const user = await this.users.findOne({
			where: { id: query.id },
			select: { id: true, name: true, email: true, createdAt: true },
		})
		if (!user) {
			this.logger.warn('User not found', { userId: query.id })
			throw new NotFoundException('Usuário não encontrado')
		}

		this.logger.log('User fetched', { userId: user.id, email: user.email })
		return {
			id: user.id,
			name: user.name,
			email: user.email,
			createdAt: user.createdAt,
		}
	}
}
