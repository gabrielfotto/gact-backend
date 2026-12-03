import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'
import type { EnvironmentVariables } from '../../../../env.validation.js'
import type {
	EmailProviderPort,
	SendEmailInput,
} from '../email-provider.port.js'

@Injectable()
export class SesEmailAdapter implements EmailProviderPort {
	private readonly client: SESv2Client
	private readonly fromEmail: string

	constructor(config: ConfigService<EnvironmentVariables, true>) {
		this.fromEmail = config.get('SES_FROM_EMAIL', { infer: true })
		this.client = new SESv2Client({
			region: config.get('AWS_REGION', { infer: true }),
			credentials: {
				accessKeyId: config.get('AWS_SES_ACCESS_KEY_ID', { infer: true }),
				secretAccessKey: config.get('AWS_SES_SECRET_ACCESS_KEY', {
					infer: true,
				}),
			},
		})
	}

	async send(input: SendEmailInput): Promise<void> {
		await this.client.send(
			new SendEmailCommand({
				FromEmailAddress: this.fromEmail,
				Destination: {
					ToAddresses: [input.to],
				},
				Content: {
					Simple: {
						Subject: { Data: input.subject },
						Body: {
							Text: { Data: input.text },
							...(input.html ? { Html: { Data: input.html } } : undefined),
						},
					},
				},
			}),
		)
	}
}
