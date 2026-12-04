/**
 * Compara Number (antigo) vs money.ts BigInt (novo).
 *
 * Rode: npx tsx scripts/demo-float-money-loss.ts
 */

import { addAmount, hasAtLeast } from '../src/transactions/money.js'

function oldAdd(balance: string, value: string): string {
	return (Number(balance) + Number(value)).toFixed(2)
}

console.log('\nValores pequenos — 10 depósitos de R$ 0,10\n')
console.log('  (soma repetida: x += 0.1, não 0.1 * 10)\n')

let floatBalance = 0
for (let i = 0; i < 10; i++) floatBalance += 0.1

let bigIntBalance = '0.00'
for (let i = 0; i < 10; i++) bigIntBalance = addAmount(bigIntBalance, '0.10')

console.log('  Number:', floatBalance)
console.log('          sacar 1.00?', floatBalance >= 1, '← perdeu')
console.log('  BigInt:', bigIntBalance)
console.log('          sacar 1.00?', hasAtLeast(bigIntBalance, '1.00'), '← ok')

console.log('\nValores grandes — saldo enorme + R$ 0,01\n')

const big = '9007199254740992.00'
const expected = '9007199254740992.01'

console.log('  Number:', oldAdd(big, '0.01'), '← perdeu (esperado', expected + ')')
console.log('  BigInt:', addAmount(big, '0.01'), '← ok')
console.log()
