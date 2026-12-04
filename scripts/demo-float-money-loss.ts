/**
 * Compara a fórmula antiga (Number + toFixed) com a implementada
 * em src/transactions/money.ts (centavos em BigInt).
 *
 * Rode: npx tsx scripts/demo-float-money-loss.ts
 */

import {
	addAmount as newAddAmount,
	formatAmount,
	toCents,
} from '../src/transactions/money.js'

/** Fórmula antiga — a que perdia centavos. */
function oldAddAmount(balance, value) {
	return (Number(balance) + Number(value)).toFixed(2)
}

console.log('=== 1) 0.1 + 0.2 (clássico do float) ===')
console.log('Number: 0.1 + 0.2 =', 0.1 + 0.2)
console.log('É igual a 0.3?', 0.1 + 0.2 === 0.3)

console.log('\n=== 2) Leitura já nasce errada (só Number) ===')
const messy = '90071992547409.99'
console.log('string :', messy)
console.log('Number :', Number(messy))
console.log('toFixed:', Number(messy).toFixed(2))
console.log('Perdeu centavo na entrada?', Number(messy).toFixed(2) !== messy)
console.log('toCents (novo):', toCents(messy).toString(), '→', formatAmount(messy))

console.log('\n=== 3) Depósito de R$ 0,01 — antigo vs implementado ===')
const balance = '9007199254740992.00' // 2^53
const deposit = '0.01'
const oldAfter = oldAddAmount(balance, deposit)
const newAfter = newAddAmount(balance, deposit)

console.log('saldo antes              :', balance)
console.log('depósito                 :', deposit)
console.log('Number + toFixed (antigo):', oldAfter)
console.log('money.ts BigInt (novo)   :', newAfter)
console.log('Antigo perdeu o centavo?', oldAfter === balance)
console.log('Novo creditou o centavo? ', newAfter === '9007199254740992.01')

console.log('\n=== 4) Resumo ===')
console.log('Perde dinheiro : oldAddAmount  → Number + toFixed(2)')
console.log('Não perde      : addAmount     → toCents (BigInt) + fromCents')
