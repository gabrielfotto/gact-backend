import {
	Column,
	CreateDateColumn,
	Entity,
	JoinColumn,
	OneToMany,
	OneToOne,
	PrimaryColumn,
	type Relation,
	UpdateDateColumn,
} from 'typeorm'
import { Transaction } from '../transactions/transactions.entity.js'
import { User } from '../users/users.entity.js'

@Entity('wallets')
export class Wallet {
	@PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
	id: string

	@Column({ type: 'numeric', precision: 18, scale: 2, default: 0 })
	balance: string

	@Column({ name: 'address_id', unique: true })
	addressId: string

	@Column({ name: 'user_id', unique: true })
	userId: string

	@OneToOne(() => User, user => user.wallet, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'user_id' })
	user: Relation<User>

	@OneToMany(() => Transaction, transaction => transaction.wallet)
	transactions: Relation<Transaction[]>

	@CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
	createdAt: Date

	@UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
	updatedAt: Date
}
