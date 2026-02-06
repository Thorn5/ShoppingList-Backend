# Database-Based Session Authentication System

## Overview

This shopping list application uses a **database-backed session authentication system** instead of JWT tokens. Sessions are stored in the PostgreSQL database with the following features:

- **Secure password hashing** using PBKDF2-SHA512
- **Session tokens** stored in the database
- **Session expiration** (24 hours by default)
- **Activity tracking** (last activity timestamp)
- **Account lockout** protection (after 5 failed login attempts)
- **Refresh tokens** for secure logout everywhere
- **Automatic cleanup** of expired sessions

## Architecture

### Database Tables

#### `users` table
Stores user profile and authentication data:
- `user_id` - Primary key
- `email` - Unique email address
- `password_hash` - PBKDF2 hashed password
- `salt` - Random salt for hashing
- `first_name` - User's first name
- `last_name` - User's last name
- `failed_login_attempts` - Failed login counter
- `account_locked_until` - Account lock timestamp
- `last_login` - Last successful login timestamp
- `email_verified` - Email verification flag

#### `sessions` table
Manages active user sessions:
- `session_id` - Primary key
- `user_id` - Foreign key to users
- `session_token` - Unique secure token (32 bytes)
- `user_agent` - Browser/client information
- `ip_address` - Client IP address
- `created_at` - Session creation timestamp
- `expires_at` - Session expiration timestamp
- `last_activity` - Last activity timestamp
- `is_active` - Boolean flag for active sessions

#### `refresh_tokens` table (Optional)
For secure logout everywhere functionality:
- `refresh_id` - Primary key
- `user_id` - Foreign key to users
- `refresh_token` - Unique refresh token
- `session_id` - Associated session
- `created_at` - Creation timestamp
- `expires_at` - Expiration timestamp
- `is_revoked` - Revocation flag

### Backend Implementation

#### Files Structure
```
src/
├── auth/
│   ├── passwordUtils.mjs       # Password hashing functions
│   ├── sessionUtils.mjs        # Session management functions
│   ├── sessionMiddleware.mjs   # Express middleware for sessions
│   └── authRoutes.mjs          # Authentication endpoints
└── server/
    └── ShoppingList_Server.mjs # Main server file
```

#### Key Functions

**`passwordUtils.mjs`**
- `hashPassword(password, salt)` - Hash a password using PBKDF2
- `verifyPassword(password, hash, salt)` - Verify a password
- `generateSessionToken()` - Generate a secure session token
- `generateRefreshToken()` - Generate a secure refresh token

**`sessionUtils.mjs`**
- `createSession(pool, userId, userAgent, ipAddress, expiryHours)` - Create a new session
- `verifySession(pool, sessionToken)` - Verify session validity
- `logoutSession(pool, sessionToken)` - Invalidate a session
- `logoutEverywhere(pool, userId)` - Invalidate all sessions for a user
- `cleanupExpiredSessions(pool)` - Clean up expired sessions

**`sessionMiddleware.mjs`**
- `createSessionMiddleware(pool)` - Middleware to extract and verify session
- `requireSession` - Protect routes (requires valid session)
- `requireAdmin` - Protect admin routes (extensible)

### API Endpoints

#### Authentication Endpoints

**POST `/auth/login`**
Authenticate user with email and password
```json
{
  "email": "charlie@example.com",
  "password": "user1"
}
```
Response (Success):
```json
{
  "success": true,
  "message": "Login successful",
  "sessionToken": "abc123...",
  "user": {
    "userId": 1,
    "firstName": "Charlie",
    "lastName": "Williams",
    "email": "charlie@example.com"
  }
}
```

**POST `/auth/register`**
Create a new user account
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "securepass123"
}
```

**POST `/auth/logout`**
Logout current session (requires valid session)
```
Headers:
  x-session-token: <session-token>
```

**POST `/auth/logoutEverywhere`**
Logout all sessions for the user
```
Headers:
  x-session-token: <session-token>
```

**GET `/auth/verify`**
Verify current session is valid
```
Headers:
  x-session-token: <session-token>
```

**GET `/auth/me`**
Get current user information
```
Headers:
  x-session-token: <session-token>
```

## Frontend Implementation

### Context: `AuthContext.jsx`
Provides authentication state management:
- `user` - Current authenticated user
- `loading` - Loading state
- `error` - Error messages
- `sessionToken` - Current session token
- `login(email, password)` - Login function
- `register(firstName, lastName, email, password)` - Register function
- `logout()` - Logout current session
- `logoutEverywhere()` - Logout all sessions
- `isAuthenticated` - Boolean flag

### Hook: `useAuth()`
Custom hook to access authentication context:
```javascript
const { user, login, logout, isAuthenticated } = useAuth();
```

### Components

**LoginPage**
- Login/Register form with toggle
- Form validation
- Error handling
- Demo credentials display
- Responsive design

**Protected Screens**
- `ListsContent` component requires authentication
- Automatically redirects to login if not authenticated

## Setup Instructions

### 1. Update Password Hashes for Demo Users

Run the password hash generator:
```bash
cd ShoppingList-Backend
node generatePasswordHashes.mjs
```

Copy the output and save it as SQL to update your database:
```bash
psql -U postgres -d your_database < "Update User Password Hashes.sql"
```

Or manually update users with the generated hashes.

### 2. Install Dependencies

Backend:
```bash
cd ShoppingList-Backend
npm install
# or
pnpm install
```

Frontend:
```bash
cd ShoppingList-Frontend
npm install
# or
pnpm install
```

### 3. Configure Environment Variables

Backend (`.env`):
```
POSTGRES_USER=postgres
POSTGRES_HOST=localhost
POSTGRES_DATABASE=shoppinglist
POSTGRES_PASSWORD=your_password
POSTGRES_PORT=5432
SERVER_PORT=8001
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
```

Frontend (`.env` or `vite.config.js`):
```
VITE_SERVER_DOMAIN=http://localhost:8001
```

### 4. Run the Application

Backend:
```bash
cd ShoppingList-Backend
npm start
```

Frontend:
```bash
cd ShoppingList-Frontend
npm run dev
```

## Demo Credentials

Use these credentials to test the authentication system:

| Email | Password | 
|-------|----------|
| charlie@example.com | user1 |
| alex@example.com | user2 |
| sam@example.com | user3 |

## Security Features

### Password Security
- **PBKDF2-SHA512** hashing with 100,000 iterations
- **Random salt** generated for each user
- Passwords are never stored in plain text

### Session Security
- **Secure random tokens** (32 bytes, 64 hex chars)
- **Session expiration** after 24 hours
- **Activity tracking** prevents zombie sessions
- **HTTPOnly cookies** prevent XSS attacks
- **Secure cookie flag** (HTTPS only in production)
- **SameSite=lax** prevents CSRF attacks

### Account Protection
- **Account lockout** after 5 failed login attempts
- **30-minute lockout duration**
- **Failed attempt tracking**
- **Last login timestamp**

### Database Cleanup
- **Automatic expiration** of old sessions
- **Periodic cleanup** function (can be run as cron job)
- **Index optimization** for performance

## Best Practices

1. **Always use HTTPS** in production
2. **Set secure environment variables** for credentials
3. **Run cleanup function periodically** to maintain database health
4. **Monitor failed login attempts** for security threats
5. **Implement rate limiting** on auth endpoints (optional)
6. **Log authentication events** for audit trails (optional)
7. **Use strong passwords** (minimum 6 characters, ideally longer)
8. **Store session tokens in localStorage** (or sessionStorage for more security)

## Extending the System

### Adding Role-Based Access Control (RBAC)

Add a `role` column to users table:
```sql
ALTER TABLE users ADD COLUMN role VARCHAR(50) DEFAULT 'user';
```

Update the `requireAdmin` middleware:
```javascript
export function requireAdmin(req, res, next) {
  if (!req.session || req.session.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}
```

### Adding Email Verification

1. Create `email_verifications` table
2. Send verification email on registration
3. Verify email before allowing login
4. Update `email_verified` flag in users table

### Adding Two-Factor Authentication

1. Create `two_factor_secrets` table
2. Generate TOTP secret on registration
3. Verify TOTP code before creating session
4. Store trusted devices for quick login

## Troubleshooting

### "Session token is missing or invalid"
- Check that the session token is being sent in the request
- Verify the token hasn't expired
- Check database connection

### "Failed to create session"
- Verify the `sessions` table exists
- Check database connection and permissions
- Review error logs

### "Too many failed login attempts"
- Account is temporarily locked (30 minutes)
- Reset by updating `account_locked_until` to NULL in database
- Or wait 30 minutes

### Password hashes don't match
- Verify the salt is correct
- Check that PBKDF2 parameters match (100k iterations, SHA512)
- Ensure password is hashed with the same salt

## Performance Optimization

### Indexes
Database indexes are created for:
- `sessions.user_id` - Find sessions by user
- `sessions.session_token` - Verify session token
- `sessions.expires_at` - Find active sessions
- `users.email` - Find user by email
- `refresh_tokens.user_id` - Find refresh tokens by user

### Connection Pooling
The application uses PostgreSQL connection pooling with a default pool size. Adjust in `ShoppingList_Server.mjs` if needed.

### Caching (Optional)
For high-traffic applications, consider caching session data in Redis to reduce database queries.

## References

- PBKDF2: https://en.wikipedia.org/wiki/PBKDF2
- Node.js Crypto: https://nodejs.org/api/crypto.html
- Express.js: https://expressjs.com/
- PostgreSQL: https://www.postgresql.org/
- OWASP: https://owasp.org/

---

**Version**: 1.0  
**Created**: February 2026  
**Last Updated**: February 2026
