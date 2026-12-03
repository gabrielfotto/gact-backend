export const EMAIL_PROVIDER_PORT = Symbol('EMAIL_PROVIDER_PORT')

export type SendEmailInput = {
	to: string
	subject: string
	text: string
	html?: string
}

export interface EmailProviderPort {
	send(input: SendEmailInput): Promise<void>
}
