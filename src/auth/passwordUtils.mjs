// passwordUtils.mjs
import bcrypt from 'bcrypt';
import crypto from 'crypto';

/**
 * Hash a password using bcrypt
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - bcrypt hash
 */
export async function hashPassword(password) {
  const saltRounds = 10;
  return await bcrypt.hash(password, saltRounds);
}

/**
 * Verify a password against a stored bcrypt hash
 * @param {string} password - Plain text password to verify
 * @param {string} storedHash - The bcrypt hash from database
 * @returns {Promise<boolean>} - True if password matches
 */
export async function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  return await bcrypt.compare(password, storedHash);
}

/**
 * Generate a secure session token
 * @returns {string} - Random hex token
 */
export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Generate a secure refresh token
 * @returns {string} - Random hex token
 */
export function generateRefreshToken() {
  return crypto.randomBytes(32).toString('hex');
}
