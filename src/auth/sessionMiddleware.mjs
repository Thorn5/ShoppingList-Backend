// sessionMiddleware.mjs
import { verifySession } from './sessionUtils.mjs';

/**
 * Session middleware - extracts and verifies session from cookies
 */
export function createSessionMiddleware(pool) {
  return async (req, res, next) => {
    // Get session token from cookies or headers
    const sessionToken = req.cookies?.sessionToken || 
                       req.headers['x-session-token'];

    if (sessionToken) {
      const { valid, sessionData } = await verifySession(pool, sessionToken);
      
      if (valid) {
        req.session = {
          token: sessionToken,
          userId: sessionData.user_id,
          firstName: sessionData.first_name,
          lastName: sessionData.last_name,
          email: sessionData.email,
          sessionId: sessionData.session_id
        };
      }
    }

    next();
  };
}

/**
 * Protect routes - requires valid session
 */
export function requireSession(req, res, next) {
  if (!req.session) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Session token is missing or invalid. Please login.'
    });
  }

  next();
}

/**
 * Protect routes - requires admin role
 * (You can extend this based on your needs)
 */
export function requireAdmin(req, res, next) {
  if (!req.session) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Session token is missing or invalid.'
    });
  }

  // Add your admin check logic here
  // For now, just pass through with requireSession

  next();
}
