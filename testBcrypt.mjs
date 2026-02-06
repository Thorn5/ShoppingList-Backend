#!/usr/bin/env node
// testBcrypt.mjs
// Debug script to test bcrypt hashing and verification

import bcrypt from 'bcrypt';
import pkg from 'pg';
import { config } from 'dotenv';

config();
const { Pool } = pkg;

const pool = new Pool({
  user: process.env.POSTGRES_USER,
  host: process.env.POSTGRES_HOST,
  database: process.env.POSTGRES_DATABASE,
  password: process.env.POSTGRES_PASSWORD,
  port: process.env.POSTGRES_PORT,
});

async function testAuthentication() {
  console.log('🔍 Testing Bcrypt Authentication\n');

  // Test 1: Generate and verify a hash
  console.log('Test 1: Hash and Verify Locally');
  console.log('=================================');
  const testPassword = 'user1';
  const hash = await bcrypt.hash(testPassword, 10);
  console.log(`Password: ${testPassword}`);
  console.log(`Generated Hash: ${hash}`);
  
  const isValid = await bcrypt.compare(testPassword, hash);
  console.log(`Verify result: ${isValid ? '✅ VALID' : '❌ INVALID'}`);
  console.log();

  // Test 2: Check database user
  console.log('Test 2: Check Database User');
  console.log('============================');
  const userResult = await pool.query(
    'SELECT user_id, email, password_hash FROM users WHERE email = $1',
    ['charlie@example.com']
  );

  if (userResult.rows.length === 0) {
    console.log('❌ User not found in database');
    process.exit(1);
  }

  const user = userResult.rows[0];
  console.log(`Email: ${user.email}`);
  console.log(`Password Hash in DB: ${user.password_hash || '(NULL)'}`);
  console.log();

  // Test 3: Verify password against database hash
  if (!user.password_hash) {
    console.log('❌ password_hash is NULL or empty in database!');
    console.log('Run the UPDATE SQL statements to set the hash.');
  } else {
    console.log('Test 3: Verify Against DB Hash');
    console.log('================================');
    const passwordToTest = 'user1';
    try {
      const match = await bcrypt.compare(passwordToTest, user.password_hash);
      console.log(`Password: ${passwordToTest}`);
      console.log(`Compare result: ${match ? '✅ VALID' : '❌ INVALID'}`);
      
      if (!match) {
        console.log('\n⚠️  Password does not match hash in database');
        console.log('Try testing with other passwords or regenerate the hash');
      }
    } catch (err) {
      console.log(`❌ Error verifying password: ${err.message}`);
      console.log('The hash in the database might be corrupted');
    }
  }

  console.log();
  console.log('Test 4: Generate Fresh Hashes');
  console.log('==============================');
  const demoUsers = [
    { email: 'charlie@example.com', password: 'user1' },
    { email: 'alex@example.com', password: 'user2' },
    { email: 'sam@example.com', password: 'user3' }
  ];

  for (const demoUser of demoUsers) {
    const newHash = await bcrypt.hash(demoUser.password, 10);
    console.log(`\n${demoUser.email}:`);
    console.log(`Password: ${demoUser.password}`);
    console.log(`New Hash: ${newHash}`);
    console.log(`\nSQL: UPDATE users SET password_hash = '${newHash}' WHERE email = '${demoUser.email}';`);
  }

  await pool.end();
  console.log('\n✅ Test complete');
}

testAuthentication().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
