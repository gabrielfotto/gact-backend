import { Logger, NotFoundException } from '@nestjs/common'
import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs'
import { UserResponseDto } from '../../dtos/index.js'
import { UserRepository } from '../../users.repository.js'

export class GetUserQuery {
	constructor(public readonly id: string) {}
}

@QueryHandler(GetUserQuery)
export class GetUserHandler implements IQueryHandler<
	GetUserQuery,
	UserResponseDto
> {
	private readonly logger = new Logger('Consulta de usuário')

	constructor(private readonly users: UserRepository) {}

	async execute(query: GetUserQuery): Promise<UserResponseDto> {
		this.logger.log('Buscando usuário', { userId: query.id })

		const user = await this.users.findById(query.id)
		if (!user) {
			this.logger.warn('Usuário não encontrado', { userId: query.id })
			throw new NotFoundException('Usuário não encontrado')
		}

		this.logger.log('Usuário obtido', { userId: user.id, email: user.email })
		return {
			id: user.id,
			name: user.name,
			email: user.email,
			emailTwoFactorEnabled: user.emailTwoFactorEnabled,
			createdAt: user.createdAt,
		}
	}
}
