// authRoutes.mjs
import express from 'express';
import { verifyPassword, hashPassword } from './passwordUtils.mjs';
import { createSession, logoutSession, verifySession, logoutEverywhere } from './sessionUtils.mjs';
import { requireSession } from './sessionMiddleware.mjs';

const router = express.Router();

/**
 * POST /auth/login
 * Authenticate user with email and password
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'Email and password are required'
      });
    }

    // Get database pool from app locals
    const pool = req.app.get('pool');

    // Find user by email
    const userResult = await pool.query(
      `SELECT user_id, first_name, last_name, email, password_hash, salt, 
              failed_login_attempts, account_locked_until
       FROM users WHERE email = $1`,
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid email or password'
      });
    }

    const user = userResult.rows[0];

    // Check if account is locked
    if (user.account_locked_until && new Date(user.account_locked_until) > new Date()) {
      return res.status(403).json({
        error: 'Account locked',
        message: 'Too many failed login attempts. Try again later.'
      });
    }

    // Verify password
    const passwordMatch = await verifyPassword(password, user.password_hash);
    if (!passwordMatch) {
      // Increment failed login attempts
      await pool.query(
        `UPDATE users SET failed_login_attempts = failed_login_attempts + 1 
         WHERE user_id = $1`,
        [user.user_id]
      );

      // Lock account if too many failed attempts
      if (user.failed_login_attempts >= 4) {
        const lockTime = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
        await pool.query(
          'UPDATE users SET account_locked_until = $1 WHERE user_id = $2',
          [lockTime, user.user_id]
        );
      }

      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid email or password'
      });
    }

    // Reset failed login attempts on successful login
    await pool.query(
      `UPDATE users 
       SET failed_login_attempts = 0, last_login = CURRENT_TIMESTAMP 
       WHERE user_id = $1`,
      [user.user_id]
    );

    // Get user agent and IP
    const userAgent = req.get('user-agent') || '';
    const ipAddress = req.ip || '';

    // Create session
    const sessionData = await createSession(
      pool,
      user.user_id,
      userAgent,
      ipAddress,
      24 // 24 hour session
    );

    // Set secure cookie
    res.cookie('sessionToken', sessionData.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // HTTPS only in prod
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000 // 24 hours in milliseconds
    });

    // Return session info
    res.json({
      success: true,
      message: 'Login successful',
      sessionToken: sessionData.sessionToken,
      user: {
        userId: user.user_id,
        firstName: user.first_name,
        lastName: user.last_name,
        email: user.email
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({
      error: 'Server error',
      message: 'An error occurred during login'
    });
  }
});

/**
 * POST /auth/register
 * Register a new user
 */
router.post('/register', async (req, res) => {
  try {
    const { firstName, lastName, email, password } = req.body;

    // Validate input
    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'All fields are required'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Invalid password',
        message: 'Password must be at least 6 characters'
      });
    }

    const pool = req.app.get('pool');

    // Check if user already exists
    const existingUser = await pool.query(
      'SELECT user_id FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        error: 'User exists',
        message: 'An account with this email already exists'
      });
    }

    // Hash password using bcrypt
    const passwordHash = await hashPassword(password);

    // Create user
    const result = await pool.query(
      `INSERT INTO users (first_name, last_name, email, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING user_id, first_name, last_name, email`,
      [firstName, lastName, email, passwordHash]
    );

    const newUser = result.rows[0];

    // Create initial session
    const userAgent = req.get('user-agent') || '';
    const ipAddress = req.ip || '';

    const sessionData = await createSession(
      pool,
      newUser.user_id,
      userAgent,
      ipAddress,
      24
    );

    // Set secure cookie
    res.cookie('sessionToken', sessionData.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      sessionToken: sessionData.sessionToken,
      user: {
        userId: newUser.user_id,
        firstName: newUser.first_name,
        lastName: newUser.last_name,
        email: newUser.email
      }
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({
      error: 'Server error',
      message: 'An error occurred during registration'
    });
  }
});

/**
 * POST /auth/logout
 * Logout current session
 */
router.post('/logout', requireSession, async (req, res) => {
  try {
    const pool = req.app.get('pool');
    await logoutSession(pool, req.session.token);

    // Clear cookie
    res.clearCookie('sessionToken');

    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({
      error: 'Server error',
      message: 'An error occurred during logout'
    });
  }
});

/**
 * POST /auth/logoutEverywhere
 * Logout all sessions for the user
 */
router.post('/logoutEverywhere', requireSession, async (req, res) => {
  try {
    const pool = req.app.get('pool');
    await logoutEverywhere(pool, req.session.userId);

    // Clear cookie
    res.clearCookie('sessionToken');

    res.json({
      success: true,
      message: 'Logged out from all devices'
    });
  } catch (err) {
    console.error('Logout everywhere error:', err);
    res.status(500).json({
      error: 'Server error',
      message: 'An error occurred'
    });
  }
});

/**
 * GET /auth/verify
 * Verify current session
 */
router.get('/verify', requireSession, async (req, res) => {
  res.json({
    valid: true,
    user: {
      userId: req.session.userId,
      firstName: req.session.firstName,
      lastName: req.session.lastName,
      email: req.session.email
    }
  });
});

/**
 * GET /auth/me
 * Get current user info
 */
router.get('/me', requireSession, async (req, res) => {
  try {
    const pool = req.app.get('pool');
    
    const result = await pool.query(
      'SELECT user_id, first_name, last_name, email FROM users WHERE user_id = $1',
      [req.session.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];
    res.json({
      userId: user.user_id,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email
    });
  } catch (err) {
    console.error('Error fetching user info:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
