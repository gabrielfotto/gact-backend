import {
	Column,
	CreateDateColumn,
	Entity,
	JoinColumn,
	OneToOne,
	PrimaryGeneratedColumn,
	UpdateDateColumn,
} from 'typeorm'
import { User } from '../users/users.entity.js'

@Entity('wallets')
export class Wallet {
	@PrimaryGeneratedColumn('uuid')
	id: string

	@Column({ type: 'numeric', precision: 18, scale: 2, default: 0 })
	balance: string

	@Column({ name: 'address_id', unique: true })
	addressId: string

	@Column({ name: 'user_id', unique: true })
	userId: string

	@OneToOne(() => User, (user) => user.wallet, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'user_id' })
	user: User

	@CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
	createdAt: Date

	@UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
	updatedAt: Date
}
