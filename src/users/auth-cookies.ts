import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { TokenPair } from '@nestjs/authentication'
import type { Request, Response } from 'express'
import type { EnvironmentVariables } from '../env.validation.js'

type SameSite = 'lax' | 'none' | 'strict'

/** Nomes base (dev/test). Em production: `__Host-` + estes. */
const ACCESS_BASE = 'gact_access_token'
const REFRESH_BASE = 'gact_refresh_token'

function trimSpaces(text: string): string {
	return text.replace(/^[ \t]+|[ \t]+$/g, '')
}

export function readCookie(
	header: string | undefined,
	name: string,
): string | undefined {
	if (!header) {
		return undefined
	}
	for (const pair of header.split(';')) {
		const eq = pair.indexOf('=')
		if (eq === -1) {
			continue
		}
		if (trimSpaces(pair.slice(0, eq)) !== name) {
			continue
		}
		let value = trimSpaces(pair.slice(eq + 1))
		if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
			value = value.slice(1, -1)
		}
		try {
			return decodeURIComponent(value)
		} catch {
			return value
		}
	}
	return undefined
}

export function parseDurationToSeconds(duration: string): number {
	const match = /^(\d+)([smhd])$/i.exec(duration.trim())
	if (!match) {
		throw new TypeError(`Duração inválida: ${duration}`)
	}
	const amount = Number(match[1])
	const unit = match[2]!.toLowerCase()
	const factors: Record<string, number> = {
		s: 1,
		m: 60,
		h: 60 * 60,
		d: 24 * 60 * 60,
	}
	return amount * factors[unit]!
}

function serializeCookie(
	name: string,
	value: string,
	attributes: {
		maxAge: number
		path?: string
		secure?: boolean
		sameSite?: SameSite
	},
): string {
	const parts = [
		`${name}=${encodeURIComponent(value)}`,
		`Max-Age=${Math.max(0, Math.floor(attributes.maxAge))}`,
		`Path=${attributes.path ?? '/'}`,
		'HttpOnly',
	]
	if (attributes.secure ?? true) {
		parts.push('Secure')
	}
	const sameSite = attributes.sameSite ?? 'lax'
	parts.push(`SameSite=${sameSite[0]!.toUpperCase()}${sameSite.slice(1)}`)
	return parts.join('; ')
}

@Injectable()
export class AuthCookies {
	private readonly sameSite: SameSite
	private readonly secure: boolean
	private readonly accessName: string
	private readonly refreshName: string
	private readonly refreshMaxAge: number

	constructor(
		config: ConfigService<EnvironmentVariables, true>,
	) {
		const nodeEnv = config.get('NODE_ENV', { infer: true })
		// Secure + __Host- só em production (HTTPS). Em HTTP local/integração o jar
		// do browser/supertest não reenvia cookies Secure.
		// Strict em prod: front e API no mesmo host (gact.portfolio.ottodev.me); cookie não vai
		// em request cross-site (mitiga CSRF clássico no browser).
		this.secure = nodeEnv === 'production'
		this.sameSite = nodeEnv === 'production' ? 'strict' : 'lax'
		this.accessName = this.secure ? `__Host-${ACCESS_BASE}` : ACCESS_BASE
		this.refreshName = this.secure
			? `__Host-${REFRESH_BASE}`
			: REFRESH_BASE
		this.refreshMaxAge = parseDurationToSeconds(
			config.get('REFRESH_TOKEN_TTL', { infer: true }),
		)
	}

	get accessCookieName(): string {
		return this.accessName
	}

	get refreshCookieName(): string {
		return this.refreshName
	}

	readAccess(req: Request | { headers: { cookie?: string } }): string | undefined {
		return readCookie(req.headers.cookie, this.accessName)
	}

	readRefresh(
		req: Request | { headers: { cookie?: string } },
	): string | undefined {
		return readCookie(req.headers.cookie, this.refreshName)
	}

	setTokens(res: Response, tokens: TokenPair): void {
		res.append(
			'Set-Cookie',
			serializeCookie(this.accessName, tokens.accessToken, {
				maxAge: tokens.expiresIn,
				secure: this.secure,
				sameSite: this.sameSite,
			}),
		)
		res.append(
			'Set-Cookie',
			serializeCookie(this.refreshName, tokens.refreshToken, {
				maxAge: this.refreshMaxAge,
				secure: this.secure,
				sameSite: this.sameSite,
			}),
		)
	}

	clear(res: Response): void {
		res.append(
			'Set-Cookie',
			serializeCookie(this.accessName, '', {
				maxAge: 0,
				secure: this.secure,
				sameSite: this.sameSite,
			}),
		)
		res.append(
			'Set-Cookie',
			serializeCookie(this.refreshName, '', {
				maxAge: 0,
				secure: this.secure,
				sameSite: this.sameSite,
			}),
		)
	}
}
