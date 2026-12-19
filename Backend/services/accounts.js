// services/accounts.js
// Helpers for creating login accounts (users rows) with hashed passwords.

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { conflict } = require('../lib/http');

function normalizePhone(phone) {
  return String(phone || '').replace(/[\s-]/g, '');
}

/** Generates a readable temporary password that satisfies the password policy. */
function temporaryPassword() {
  return `Fg-${crypto.randomBytes(4).toString('hex')}${crypto.randomInt(10, 99)}`;
}

async function assertUnique(client, { email, phone, excludeUserId = null }) {
  const { rows } = await client.query(
    `SELECT LOWER(email) = LOWER($1) AS email_taken, phone = $2 AS phone_taken
       FROM users WHERE (LOWER(email) = LOWER($1) OR phone = $2) AND ($3::uuid IS NULL OR id <> $3::uuid)`,
    [email, phone, excludeUserId]
  );
  if (rows.some((r) => r.email_taken)) throw conflict('An account with this email address already exists.', [{ field: 'email', message: 'Email already in use.' }]);
  if (rows.some((r) => r.phone_taken)) throw conflict('An account with this phone number already exists.', [{ field: 'phone', message: 'Phone already in use.' }]);
}

/**
 * Creates a users row. Returns { user, temporaryPassword? }.
 * If no password is supplied a temporary one is generated and returned once.
 */
async function createUser(client, { name, email, phone, role, password }) {
  const cleanPhone = normalizePhone(phone);
  await assertUnique(client, { email, phone: cleanPhone });
  const plain = password || temporaryPassword();
  const hash = await bcrypt.hash(plain, 12);
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role, phone)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, phone, role, is_active, created_at`,
    [name.trim(), email.trim().toLowerCase(), hash, role, cleanPhone]
  );
  return { user: rows[0], temporaryPassword: password ? undefined : plain };
}

module.exports = { createUser, assertUnique, normalizePhone, temporaryPassword };
