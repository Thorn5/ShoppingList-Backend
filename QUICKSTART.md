# Quick Start Guide - Authentication Setup

## Step 1: Generate Password Hashes

Run the password hash generator script:

```bash
cd ShoppingList-Backend
node generatePasswordHashes.mjs
```

This will output:
1. **Password Hash Values** - Copy these values
2. **SQL Update Statements** - Use these to update your database

Example output:
```
charlie@example.com: hash="f6c1e1f9..." salt="a7b8c9d0..."
alex@example.com: hash="e5f4d3c2..." salt="b9c0d1e2..."
sam@example.com: hash="d4e3f2a1..." salt="c1d2e3f4..."
```

## Step 2: Update Database with Password Hashes

Option A: Using the generated SQL statements
```bash
# Copy the SQL output from step 1 and run it:
psql -U postgres -d shoppinglist -c "UPDATE users SET password_hash='...', salt='...' WHERE email='...'"
```

Option B: Using the SQL file
Edit `Update User Password Hashes.sql` with the generated hash values, then run:
```bash
psql -U postgres -d shoppinglist < "Todo&ShoppingList Populate Users.sql"
psql -U postgres -d shoppinglist < "Update User Password Hashes.sql"
```

## Step 3: Install Backend Dependencies

```bash
cd ShoppingList-Backend
npm install  # or: pnpm install
```

Required packages:
- `express` - Web framework
- `pg` - PostgreSQL client
- `cors` - CORS middleware
- `cookie-parser` - Cookie parsing
- `dotenv` - Environment variables

## Step 4: Install Frontend Dependencies

```bash
cd ShoppingList-Frontend
npm install  # or: pnpm install
```

## Step 5: Configure Environment Variables

### Backend `.env` file

Create a file at `ShoppingList-Backend/.env`:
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

### Frontend Configuration

The frontend uses Vite environment variables. They're configured in `vite.config.js`:
```javascript
// Use VITE_SERVER_DOMAIN environment variable
const serverDomain = process.env.VITE_SERVER_DOMAIN || 'http://localhost:8001';
```

Or create a `.env` file:
```
VITE_SERVER_DOMAIN=http://localhost:8001
```

## Step 6: Start the Application

### Terminal 1: Backend Server
```bash
cd ShoppingList-Backend
npm start
# Server runs on http://localhost:8001
```

### Terminal 2: Frontend Development Server
```bash
cd ShoppingList-Frontend
npm run dev
# Frontend runs on http://localhost:5173
```

## Step 7: Test Authentication

1. Open browser: `http://localhost:5173`
2. You'll see the login page
3. Use these credentials to test:

```
Email: charlie@example.com
Password: user1
```

Or create a new account by clicking "Sign up"

## Troubleshooting

### "Cannot find module" errors
- Run `npm install` in both backend and frontend directories
- Delete `node_modules` and `package-lock.json`, then reinstall

### "Connection refused" errors
- Ensure PostgreSQL is running
- Check `.env` file has correct database credentials
- Verify database `shoppinglist` exists

### "Undefined environment variables"
- Check `.env` file is in the correct directory
- Ensure all required variables are set
- Restart the server after changing `.env`

### Password verification fails
- Run `generatePasswordHashes.mjs` again to get correct values
- Ensure password hashes match the generated ones exactly
- Check that salt matches the generated salt

### CORS errors
- Backend CORS is configured for `http://localhost:5173`
- If using different port, update `CLIENT_ORIGIN` in backend `.env`

## Files Created

```
ShoppingList-Backend/
├── src/auth/
│   ├── passwordUtils.mjs
│   ├── sessionUtils.mjs
│   ├── sessionMiddleware.mjs
│   ├── authRoutes.mjs
├── generatePasswordHashes.mjs
├── AUTHENTICATION.md
└── [updated] src/server/ShoppingList_Server.mjs
└── [updated] package.json

ShoppingList-Frontend/
├── src/context/
│   ├── AuthContext.jsx
├── src/components/LoginPage/
│   ├── LoginPage.jsx
│   ├── LoginPage.css
├── src/hooks/
│   ├── useAuth.js
└── [updated] src/main.jsx
└── [updated] src/App.jsx

ShoppingList-Data&SQL/
├── [new] Update User Password Hashes.sql
└── [existing schemas and data]
```

## Next Steps

1. **Test the authentication flow**
   - Login with demo credentials
   - Create a new account
   - Verify session persists on page refresh
   - Test logout

2. **Customize as needed**
   - Modify LoginPage styling
   - Add additional user fields
   - Implement role-based access
   - Add two-factor authentication

3. **Deploy to production**
   - Set `NODE_ENV=production`
   - Use HTTPS for secure cookies
   - Set strong database passwords
   - Configure proper CORS origins
   - Set up database backups

4. **Monitor and maintain**
   - Check failed login attempts
   - Run session cleanup regularly
   - Monitor database performance
   - Review authentication logs

## Support

For more detailed information, see:
- `AUTHENTICATION.md` - Complete authentication system documentation
- Backend code comments in `src/auth/` modules
- Frontend code comments in `src/context/` and `src/components/LoginPage/`

---

Happy coding!
