// sessionUtils.mjs
import { generateSessionToken, generateRefreshToken } from './passwordUtils.mjs';

/**
 * Create a new session in the database
 * @param {object} pool - Database pool
 * @param {number} userId - User ID
 * @param {string} userAgent - User agent string
 * @param {string} ipAddress - IP address
 * @param {number} expiryHours - Session expiry in hours (default 24)
 * @returns {Object} - { sessionToken, sessionId, expiresAt }
 */
export async function createSession(pool, userId, userAgent, ipAddress, expiryHours = 24) {
  const sessionToken = generateSessionToken();
  const expiresAt = new Date(Date.now() + expiryHours * 60 * 60 * 1000);

  try {
    const query = `
      INSERT INTO sessions (user_id, session_token, user_agent, ip_address, expires_at, is_active)
      VALUES ($1, $2, $3, $4, $5, true)
      RETURNING session_id, session_token, expires_at
    `;

    const result = await pool.query(query, [userId, sessionToken, userAgent, ipAddress, expiresAt]);
    
    return {
      sessionToken: result.rows[0].session_token,
      sessionId: result.rows[0].session_id,
      expiresAt: result.rows[0].expires_at
    };
  } catch (err) {
    console.error('Error creating session:', err);
    throw new Error('Failed to create session');
  }
}

/**
 * Verify a session token is valid and not expired
 * @param {object} pool - Database pool
 * @param {string} sessionToken - Session token to verify
 * @returns {Object} - { valid: boolean, sessionData: object or null }
 */
export async function verifySession(pool, sessionToken) {
  if (!sessionToken) {
    return { valid: false, sessionData: null };
  }

  try {
    const query = `
      SELECT 
        s.session_id,
        s.user_id,
        s.expires_at,
        s.is_active,
        u.first_name,
        u.last_name,
        u.email
      FROM sessions s
      JOIN users u ON s.user_id = u.user_id
      WHERE s.session_token = $1
        AND s.is_active = true
        AND s.expires_at > CURRENT_TIMESTAMP
    `;

    const result = await pool.query(query, [sessionToken]);

    if (result.rows.length === 0) {
      return { valid: false, sessionData: null };
    }

    // Update last_activity
    await pool.query(
      'UPDATE sessions SET last_activity = CURRENT_TIMESTAMP WHERE session_token = $1',
      [sessionToken]
    );

    return { valid: true, sessionData: result.rows[0] };
  } catch (err) {
    console.error('Error verifying session:', err);
    return { valid: false, sessionData: null };
  }
}

/**
 * Logout (invalidate) a session
 * @param {object} pool - Database pool
 * @param {string} sessionToken - Session token to invalidate
 * @returns {boolean} - True if successful
 */
export async function logoutSession(pool, sessionToken) {
  try {
    await pool.query(
      'UPDATE sessions SET is_active = false WHERE session_token = $1',
      [sessionToken]
    );
    return true;
  } catch (err) {
    console.error('Error logging out session:', err);
    return false;
  }
}

/**
 * Create a refresh token for secure logout everywhere
 * @param {object} pool - Database pool
 * @param {number} userId - User ID
 * @param {number} sessionId - Session ID
 * @param {number} expiryDays - Refresh token expiry in days (default 7)
 * @returns {string} - Refresh token
 */
export async function createRefreshToken(pool, userId, sessionId, expiryDays = 7) {
  const refreshToken = generateRefreshToken();
  const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);

  try {
    await pool.query(
      `INSERT INTO refresh_tokens (user_id, refresh_token, session_id, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [userId, refreshToken, sessionId, expiresAt]
    );

    return refreshToken;
  } catch (err) {
    console.error('Error creating refresh token:', err);
    throw new Error('Failed to create refresh token');
  }
}

/**
 * Verify and use a refresh token to create a new session
 * @param {object} pool - Database pool
 * @param {string} refreshToken - Refresh token
 * @param {string} userAgent - User agent string
 * @param {string} ipAddress - IP address
 * @returns {Object} - { newSessionToken, expiresAt } or null if invalid
 */
export async function refreshSessionWithToken(pool, refreshToken, userAgent, ipAddress) {
  try {
    const result = await pool.query(
      `SELECT user_id FROM refresh_tokens 
       WHERE refresh_token = $1 
         AND is_revoked = false 
         AND expires_at > CURRENT_TIMESTAMP`,
      [refreshToken]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const userId = result.rows[0].user_id;
    const newSession = await createSession(pool, userId, userAgent, ipAddress);
    
    return newSession;
  } catch (err) {
    console.error('Error refreshing session:', err);
    return null;
  }
}

/**
 * Logout everywhere - revoke all sessions and refresh tokens for a user
 * @param {object} pool - Database pool
 * @param {number} userId - User ID
 * @returns {boolean} - True if successful
 */
export async function logoutEverywhere(pool, userId) {
  try {
    // Deactivate all sessions
    await pool.query(
      'UPDATE sessions SET is_active = false WHERE user_id = $1',
      [userId]
    );

    // Revoke all refresh tokens
    await pool.query(
      'UPDATE refresh_tokens SET is_revoked = true WHERE user_id = $1',
      [userId]
    );

    return true;
  } catch (err) {
    console.error('Error logging out everywhere:', err);
    return false;
  }
}

/**
 * Clean up expired sessions and tokens (should be run periodically)
 * @param {object} pool - Database pool
 */
export async function cleanupExpiredSessions(pool) {
  try {
    await pool.query('SELECT cleanup_expired_sessions()');
    console.log('Expired sessions cleaned up');
  } catch (err) {
    console.error('Error cleaning up expired sessions:', err);
  }
}
