#!/usr/bin/env node
// generatePasswordHashes.mjs
// This script generates bcrypt password hashes for demo users
// Run with: node generatePasswordHashes.mjs

import bcrypt from 'bcrypt';

async function generateHashes() {
  const demoUsers = [
    { email: 'charlie@example.com', password: 'user1' },
    { email: 'alex@example.com', password: 'user2' },
    { email: 'sam@example.com', password: 'user3' }
  ];

  console.log('Password Hash Generator for Demo Users');
  console.log('=====================================\n');

  const updateStatements = [];

  for (const user of demoUsers) {
    const hash = await bcrypt.hash(user.password, 10);
    console.log(`User: ${user.email}`);
    console.log(`Password: ${user.password}`);
    console.log(`Bcrypt Hash: ${hash}`);
    console.log();

    updateStatements.push(`
-- Update ${user.email} with password "${user.password}"
UPDATE users 
SET 
  password_hash = '${hash}',
  failed_login_attempts = 0,
  email_verified = true
WHERE email = '${user.email}';`);
  }

  console.log('\nSQL Update Statements:');
  console.log('======================');
  console.log(updateStatements.join('\n'));

  // Also output just the values for easy copying
  console.log('\n\nPassword Hash Values:');
  console.log('====================');
  for (const user of demoUsers) {
    const hash = await bcrypt.hash(user.password, 10);
    console.log(`${user.email}: hash="${hash}"`);
  }
}

generateHashes().catch(console.error);
