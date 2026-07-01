import pool from '../config/database.js';

export class Wallet {
  /**
   * Look up the wallets row for a user.
   * Returns the DB row (with the real balance) when the wallet exists, or a
   * zero-balance sentinel when no row is found — preserving the existing
   * contract that callers (e.g. GET /api/auth/me) rely on.
   *
   * @param {string} userId
   * @returns {Promise<{user_id: string, balance: number|string, currency: string, is_active: boolean, [key: string]: any}>}
   */
  static async findByUserId(userId) {
    const { rows } = await pool.query(
      'SELECT * FROM wallets WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    if (rows.length === 0) {
      // No wallet row yet — return the zero-balance sentinel that callers expect.
      return { user_id: userId, balance: 0, currency: 'MXN', is_active: false };
    }
    return rows[0];
  }

  /**
   * Insert a new wallet row for a user (called at registration).
   * Uses ON CONFLICT DO UPDATE so it is idempotent and always returns the row.
   *
   * @param {string} userId
   * @param {{currency?: string}} [options]
   * @returns {Promise<object>}
   */
  static async create(userId, options = {}) {
    const currency = options.currency || 'MXN';
    const { rows } = await pool.query(
      `INSERT INTO wallets (user_id, currency)
       VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [userId, currency]
    );
    return rows[0];
  }
}

export default Wallet;
