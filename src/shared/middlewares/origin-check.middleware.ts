// Para verificar se a origem da requisição é permitida (evitar CSRF)

import type { NextFunction, Request, Response } from 'express'
import { isCorsOriginAllowed } from '../../cors.config.js'

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function originCheckMiddleware(
	nodeEnv: 'development' | 'production' | 'test',
) {
	return (req: Request, res: Response, next: NextFunction): void => {
		if (!MUTATING.has(req.method)) {
			next()
			return
		}

		const origin = req.headers.origin
		if (!origin) {
			next()
			return
		}

		if (!isCorsOriginAllowed(nodeEnv, origin)) {
			res.status(403).json({
				statusCode: 403,
				message: 'Origin não permitida',
			})
			return
		}

		next()
	}
}
