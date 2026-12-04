import { ArgumentsHost, Logger, NotFoundException } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AllExceptionsFilter } from '../all-exceptions.filter.js'

describe('AllExceptionsFilter', () => {
	const json = vi.fn()
	const status = vi.fn(() => ({ json }))
	const host = {
		switchToHttp: () => ({
			getResponse: () => ({ status }),
		}),
	} as unknown as ArgumentsHost

	let filter: AllExceptionsFilter

	beforeEach(() => {
		vi.clearAllMocks()
		filter = new AllExceptionsFilter()
	})

	it('preserva status e body de HttpException sem logar', () => {
		const errorSpy = vi
			.spyOn(Logger.prototype, 'error')
			.mockImplementation(() => undefined)
		const exception = new NotFoundException('Usuário não encontrado')

		filter.catch(exception, host)

		expect(status).toHaveBeenCalledWith(404)
		expect(json).toHaveBeenCalledWith(exception.getResponse())
		expect(errorSpy).not.toHaveBeenCalled()
		errorSpy.mockRestore()
	})

	it('loga erros inesperados e retorna 500 genérico', () => {
		const errorSpy = vi
			.spyOn(Logger.prototype, 'error')
			.mockImplementation(() => undefined)
		const exception = new Error('boom')

		filter.catch(exception, host)

		expect(errorSpy).toHaveBeenCalled()
		expect(status).toHaveBeenCalledWith(500)
		expect(json).toHaveBeenCalledWith({
			statusCode: 500,
			message: 'Erro interno do servidor',
		})
		errorSpy.mockRestore()
	})
})
