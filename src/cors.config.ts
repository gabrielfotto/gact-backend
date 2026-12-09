export const PRODUCTION_CORS_ORIGIN = 'https://gact.portfolio.ottodev.me'

// TODO: remover LEGACY_PRODUCTION_CORS_ORIGIN depois da migração para portfolio.*
export const LEGACY_PRODUCTION_CORS_ORIGIN = 'https://gact.ottodev.me'

const PRODUCTION_CORS_ORIGINS = new Set([
	PRODUCTION_CORS_ORIGIN,
	LEGACY_PRODUCTION_CORS_ORIGIN, // legado — remover depois
])

const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i

export function isCorsOriginAllowed(
	nodeEnv: 'development' | 'production' | 'test',
	origin: string | undefined,
): boolean {
	if (!origin) {
		return true
	}

	if (nodeEnv === 'production') {
		return PRODUCTION_CORS_ORIGINS.has(origin)
	}

	return LOCALHOST_ORIGIN.test(origin)
}

export function corsOriginDelegate(
	nodeEnv: 'development' | 'production' | 'test',
): (
	origin: string | undefined,
	callback: (error: Error | null, allow?: boolean) => void,
) => void {
	return (origin, callback) => {
		callback(null, isCorsOriginAllowed(nodeEnv, origin))
	}
}
