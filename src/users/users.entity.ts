import {
	Column,
	CreateDateColumn,
	Entity,
	OneToOne,
	PrimaryColumn,
	type Relation,
	UpdateDateColumn,
} from 'typeorm'
import { Wallet } from '../wallets/wallets.entity.js'

@Entity('users')
export class User {
	@PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
	id: string

	@Column()
	name: string

	@Column({ unique: true })
	email: string

	@Column({ name: 'password_hash' })
	passwordHash: string

	@Column({ name: 'email_two_factor_enabled', default: false })
	emailTwoFactorEnabled: boolean

	@OneToOne(() => Wallet, wallet => wallet.user)
	wallet?: Relation<Wallet>

	@CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
	createdAt: Date

	@UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
	updatedAt: Date
}

declare module '@nestjs/authentication' {
	interface AuthenticationTypes {
		user: User
	}
}
