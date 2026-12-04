import {
	ArgumentsHost,
	Catch,
	ExceptionFilter,
	HttpException,
	HttpStatus,
	Logger,
} from '@nestjs/common'

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
	private readonly logger = new Logger(AllExceptionsFilter.name)

	catch(exception: unknown, host: ArgumentsHost) {
		const res = host.switchToHttp().getResponse<{
			status: (code: number) => { json: (body: unknown) => void }
		}>()

		if (exception instanceof HttpException) {
			const status = exception.getStatus()
			const body = exception.getResponse()
			res
				.status(status)
				.json(
					typeof body === 'string'
						? { statusCode: status, message: body }
						: body,
				)
			return
		}

		this.logger.error(exception instanceof Error ? exception.stack : exception)
		res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
			statusCode: 500,
			message: 'Erro interno do servidor',
		})
	}
}
