export const PRODUCTION_CORS_ORIGIN = 'https://gact.portfolio.ottodev.me'

const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i

export function isCorsOriginAllowed(
	nodeEnv: 'development' | 'production' | 'test',
	origin: string | undefined,
): boolean {
	if (!origin) {
		return true
	}

	if (nodeEnv === 'production') {
		return origin === PRODUCTION_CORS_ORIGIN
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
