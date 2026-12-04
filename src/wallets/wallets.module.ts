import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { GetMyWalletHandler } from './cqrs/queries/index.js'
import { WalletsController } from './wallets.controller.js'
import { Wallet } from './wallets.entity.js'
import { WalletRepository } from './wallets.repository.js'

@Module({
	imports: [TypeOrmModule.forFeature([Wallet])],
	controllers: [WalletsController],
	providers: [WalletRepository, GetMyWalletHandler],
	exports: [WalletRepository, TypeOrmModule],
})
export class WalletsModule {}
