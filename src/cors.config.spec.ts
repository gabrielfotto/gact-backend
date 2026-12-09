import { describe, expect, it } from 'vitest'
import {
	LEGACY_PRODUCTION_CORS_ORIGIN,
	PRODUCTION_CORS_ORIGIN,
	isCorsOriginAllowed,
} from './cors.config.js'

describe('isCorsOriginAllowed', () => {
	it('em production permite gact.portfolio.ottodev.me e o host legado', () => {
		expect(isCorsOriginAllowed('production', PRODUCTION_CORS_ORIGIN)).toBe(
			true,
		)
		expect(
			isCorsOriginAllowed('production', LEGACY_PRODUCTION_CORS_ORIGIN),
		).toBe(true)
		expect(
			isCorsOriginAllowed('production', 'http://gact.portfolio.ottodev.me'),
		).toBe(false)
		expect(
			isCorsOriginAllowed('production', 'http://localhost:3000'),
		).toBe(false)
	})

	it('em development permite localhost e 127.0.0.1', () => {
		expect(
			isCorsOriginAllowed('development', 'http://localhost:5173'),
		).toBe(true)
		expect(
			isCorsOriginAllowed('development', 'http://127.0.0.1:3000'),
		).toBe(true)
		expect(
			isCorsOriginAllowed('development', PRODUCTION_CORS_ORIGIN),
		).toBe(false)
	})

	it('em test segue a política de development', () => {
		expect(isCorsOriginAllowed('test', 'http://localhost:3000')).toBe(true)
		expect(isCorsOriginAllowed('test', PRODUCTION_CORS_ORIGIN)).toBe(false)
	})

	it('permite request sem Origin (curl, same-origin, integração)', () => {
		expect(isCorsOriginAllowed('production', undefined)).toBe(true)
		expect(isCorsOriginAllowed('development', undefined)).toBe(true)
	})
})
