import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Wallet } from '../models/Wallet.js'

// Mock the pg pool so tests never touch a real database.
// vi.mock is hoisted by vitest before imports, so the mock is in place when
// Wallet.js imports pool from '../config/database.js'.
vi.mock('../config/database.js', () => ({
  default: { query: vi.fn() }
}))

// Import pool AFTER vi.mock so we get the mocked version.
const { default: pool } = await import('../config/database.js')

describe('Wallet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ── findByUserId ────────────────────────────────────────────────────────────

  it('returns real balance when wallet row exists (credited wallet)', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{
        id: 'wallet-uuid-1',
        user_id: 'user-1',
        balance: '250.75',
        currency: 'MXN',
        is_active: true
      }]
    })
    const wallet = await Wallet.findByUserId('user-1')
    expect(Number(wallet.balance)).toBe(250.75)
    expect(wallet.user_id).toBe('user-1')
    expect(wallet.currency).toBe('MXN')
    expect(wallet.is_active).toBe(true)
  })

  it('returns balance 0 sentinel when no wallet row exists', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    const wallet = await Wallet.findByUserId('new-user')
    expect(wallet.balance).toBe(0)
    expect(wallet.user_id).toBe('new-user')
    expect(wallet.currency).toBe('MXN')
  })

  it('queries wallets table with the correct userId parameter', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    await Wallet.findByUserId('target-user')
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('wallets'),
      ['target-user']
    )
  })

  // ── create ──────────────────────────────────────────────────────────────────

  it('inserts a wallet row and returns it', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{
        id: 'wallet-uuid-2',
        user_id: 'user-2',
        balance: '0.00',
        currency: 'MXN',
        is_active: true
      }]
    })
    const wallet = await Wallet.create('user-2')
    expect(wallet.user_id).toBe('user-2')
    expect(wallet.currency).toBe('MXN')
  })

  it('respects currency option when creating a wallet', async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{
        id: 'wallet-uuid-3',
        user_id: 'user-3',
        balance: '0.00',
        currency: 'USD',
        is_active: true
      }]
    })
    const wallet = await Wallet.create('user-3', { currency: 'USD' })
    expect(wallet.currency).toBe('USD')
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO wallets'),
      ['user-3', 'USD']
    )
  })
})
