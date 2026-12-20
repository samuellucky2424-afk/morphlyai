import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './wallet.js';

const derive = promisify(scrypt);
const work = { cost: 65536, blockSize: 8, parallelization: 2, maxmem: 80 * 1024 * 1024 };
const dummySalt = randomBytes(16);
const dummyHash = randomBytes(64);
const sessionLifetime = 30 * 24 * 60 * 60;
const tokenFormat = /^[a-f0-9]{64}$/;
const emailFormat = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

const digest = token => createHash('sha256').update(token).digest('hex');

export function createAccounts({ db, transaction, grantWallet }) {
  let hashing = 0;
  let attempts = [];

  function credentials(body, signingUp) {
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (email.length > 254 || !emailFormat.test(email)) {
      throw new HttpError(400, 'Enter a valid email address.');
    }
    if (!password || password.length > 128 || (signingUp && password.length < 12)) {
      throw new HttpError(400, signingUp ? 'Use 12 to 128 characters for your password.' : 'Enter your password.');
    }
    const now = Date.now();
    attempts = attempts.filter(attempt => attempt > now - 60_000);
    if (attempts.length >= 20 || hashing >= 2) throw new HttpError(429, 'Too many attempts. Wait a moment and try again.');
    attempts.push(now);
    return { email, password };
  }

  async function passwordHash(password, salt) {
    hashing++;
    try {
      return await derive(password, salt, 64, work);
    } finally {
      hashing--;
    }
  }

  function revoke(token) {
    if (tokenFormat.test(token || '')) {
      db.prepare('DELETE FROM account_sessions WHERE token_hash = ?').run(digest(token));
    }
  }

  function newSession(account, oldToken) {
    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    revoke(oldToken);
    db.prepare('DELETE FROM account_sessions WHERE expires_at <= ?').run(now);
    db.prepare('INSERT INTO account_sessions (token_hash, owner, expires_at) VALUES (?, ?, ?)')
      .run(digest(token), account.id, now + sessionLifetime * 1000);
    return { token, account };
  }

  async function signup(body, oldToken) {
    const { email, password } = credentials(body, true);
    const salt = randomBytes(16);
    const hash = await passwordHash(password, salt);
    return transaction(() => {
      if (db.prepare('SELECT 1 FROM accounts WHERE email = ?').get(email)) {
        throw new HttpError(409, 'An account already uses this email. Log in instead.');
      }
      const id = randomUUID();
      grantWallet(id);
      db.prepare('INSERT INTO accounts (id, email, salt, password_hash) VALUES (?, ?, ?, ?)')
        .run(id, email, salt.toString('hex'), hash.toString('hex'));
      return newSession({ id, email }, oldToken);
    });
  }

  async function login(body, oldToken) {
    const { email, password } = credentials(body, false);
    const row = db.prepare('SELECT id, salt, password_hash FROM accounts WHERE email = ?').get(email);
    const hash = await passwordHash(password, row ? Buffer.from(row.salt, 'hex') : dummySalt);
    const matches = timingSafeEqual(hash, row ? Buffer.from(row.password_hash, 'hex') : dummyHash);
    if (!row || !matches) throw new HttpError(401, 'Email or password is incorrect.');
    return transaction(() => newSession({ id: row.id, email }, oldToken));
  }

  function current(token) {
    if (!tokenFormat.test(token || '')) return null;
    const row = db.prepare(`
      SELECT accounts.id, accounts.email
      FROM account_sessions JOIN accounts ON accounts.id = account_sessions.owner
      WHERE token_hash = ? AND expires_at > ?
    `).get(digest(token), Date.now());
    return row ? { id: row.id, email: row.email } : null;
  }

  return { login, signup, current, revoke, sessionLifetime };
}
