import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { modes } from '../public/modes.js';

export const STARTING_CREDITS = 8000;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function openWalletStore(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS wallets (
      id TEXT PRIMARY KEY,
      available INTEGER NOT NULL CHECK (available >= 0)
    );
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      wallet_id TEXT NOT NULL REFERENCES wallets(id),
      request_id TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      mode TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending','complete','failed','cancelled')),
      reserved INTEGER NOT NULL CHECK (reserved > 0),
      charged INTEGER NOT NULL DEFAULT 0 CHECK (charged BETWEEN 0 AND reserved),
      output TEXT,
      UNIQUE(wallet_id, request_id)
    );
    CREATE TABLE IF NOT EXISTS ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wallet_id TEXT NOT NULL REFERENCES wallets(id),
      job_id TEXT REFERENCES jobs(id),
      kind TEXT NOT NULL CHECK (kind IN ('grant','reserve','charge','refund')),
      credits INTEGER NOT NULL CHECK (credits > 0),
      delta INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      UNIQUE(job_id, kind)
    );
    CREATE INDEX IF NOT EXISTS ledger_owner ON ledger(wallet_id, id DESC);
    CREATE INDEX IF NOT EXISTS jobs_owner_status ON jobs(wallet_id, status);
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY REFERENCES wallets(id),
      email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS account_sessions (
      token_hash TEXT PRIMARY KEY,
      owner TEXT NOT NULL REFERENCES accounts(id),
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS account_session_expiry ON account_sessions(expires_at);
    CREATE TABLE IF NOT EXISTS account_threads (
      owner TEXT NOT NULL REFERENCES accounts(id),
      id TEXT NOT NULL,
      mode TEXT NOT NULL,
      title TEXT NOT NULL,
      PRIMARY KEY (owner, id)
    );
    CREATE TABLE IF NOT EXISTS account_runs (
      sequence INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id TEXT NOT NULL UNIQUE REFERENCES jobs(id),
      owner TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      prompt TEXT NOT NULL,
      attachment_name TEXT,
      FOREIGN KEY (owner, thread_id) REFERENCES account_threads(owner, id)
    );
    CREATE INDEX IF NOT EXISTS account_run_order ON account_runs(owner, sequence);
    CREATE TRIGGER IF NOT EXISTS ledger_no_update BEFORE UPDATE ON ledger
      BEGIN SELECT RAISE(ABORT, 'Ledger is append-only'); END;
    CREATE TRIGGER IF NOT EXISTS ledger_no_delete BEFORE DELETE ON ledger
      BEGIN SELECT RAISE(ABORT, 'Ledger is append-only'); END;
  `);

  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function entry(wallet, job, kind, credits, delta) {
    db.prepare('INSERT INTO ledger (wallet_id, job_id, kind, credits, delta) VALUES (?, ?, ?, ?, ?)')
      .run(wallet, job, kind, credits, delta);
  }

  function snapshot(id) {
    const row = db.prepare(`
      SELECT available,
        (SELECT coalesce(sum(reserved), 0) FROM jobs WHERE wallet_id = wallets.id AND status = 'pending') AS reserved,
        (SELECT coalesce(sum(credits), 0) FROM ledger WHERE wallet_id = wallets.id AND kind = 'charge') AS spent
      FROM wallets WHERE id = ?
    `).get(id);
    const ledger = db.prepare(`
      SELECT ledger.id, kind, credits, delta, created_at AS createdAt, jobs.mode
      FROM ledger LEFT JOIN jobs ON jobs.id = ledger.job_id
      WHERE ledger.wallet_id = ? ORDER BY ledger.id DESC LIMIT 50
    `).all(id);
    return { ...row, ledger };
  }

  function authenticate(token) {
    if (!/^[a-f0-9]{64}$/.test(token || '')) return null;
    const id = createHash('sha256').update(token).digest('hex');
    return db.prepare('SELECT id FROM wallets WHERE id = ?').get(id)?.id || null;
  }

  function grantWallet(id) {
    db.prepare('INSERT INTO wallets (id, available) VALUES (?, ?)').run(id, STARTING_CREDITS);
    entry(id, null, 'grant', STARTING_CREDITS, STARTING_CREDITS);
  }

  function createSession() {
    const token = randomBytes(32).toString('hex');
    const id = createHash('sha256').update(token).digest('hex');
    transaction(() => grantWallet(id));
    return { id, token };
  }

  function collectAccountHistory(owner) {
    const rows = db.prepare(`
      SELECT t.id AS thread_id, t.title, t.mode, r.prompt, r.attachment_name,
        j.id AS job_id, j.status, j.output
      FROM account_runs r
      JOIN account_threads t ON t.owner = r.owner AND t.id = r.thread_id
      JOIN jobs j ON j.id = r.job_id
      WHERE r.owner = ?
      ORDER BY r.sequence DESC LIMIT 200
    `).all(owner).reverse();
    const history = new Map();
    let pendingRun = null;
    for (const row of rows) {
      if (!history.has(row.thread_id)) history.set(row.thread_id, {
        id: row.thread_id, title: row.title, mode: row.mode, turns: [],
      });
      const thread = history.get(row.thread_id);
      thread.turns.push({ role: 'user', prompt: row.prompt, attachmentName: row.attachment_name,
        text: row.prompt + (row.attachment_name ? '\n' + row.attachment_name : '') });
      if (row.status === 'pending') {
        pendingRun = { jobId: row.job_id, threadId: row.thread_id, request: { prompt: row.prompt } };
        continue;
      }
      const result = row.status === 'complete' ? JSON.parse(row.output) : {
        text: row.status === 'cancelled'
          ? 'Run cancelled. Your reserved demo credits were returned.'
          : 'The demo run ended early. Your reserved credits were returned.',
      };
      thread.turns.push({ ...result, role: 'assistant', prompt: row.prompt });
    }
    return { threads: Object.fromEntries(history), pendingRun };
  }

  function reserve(wallet, request, recordHistory = false) {
    const { requestId, mode, prompt, attachment } = request;
    const { reserve: credits } = modes[mode];
    const context = { mode, prompt, attachment };
    if (recordHistory) context.threadId = request.threadId;
    const fingerprint = createHash('sha256').update(JSON.stringify(context)).digest('hex');
    return transaction(() => {
      const prior = db.prepare('SELECT * FROM jobs WHERE wallet_id = ? AND request_id = ?').get(wallet, requestId);
      if (prior) {
        if (prior.fingerprint !== fingerprint) throw new HttpError(409, 'This request ID already has a different prompt.');
        return { id: prior.id, created: false };
      }
      const pending = db.prepare("SELECT count(*) AS count FROM jobs WHERE wallet_id = ? AND status = 'pending'").get(wallet);
      if (pending.count >= 4) throw new HttpError(429, 'Wait for a run to finish before starting another.');
      const update = db.prepare('UPDATE wallets SET available = available - ? WHERE id = ? AND available >= ?').run(credits, wallet, credits);
      if (!update.changes) throw new HttpError(402, 'You need ' + credits + ' available credits to start this run.');
      const id = randomUUID();
      db.prepare(`
        INSERT INTO jobs (id, wallet_id, request_id, fingerprint, mode, status, reserved)
        VALUES (?, ?, ?, ?, ?, 'pending', ?)
      `).run(id, wallet, requestId, fingerprint, mode, credits);
      if (recordHistory) {
        const { threadId } = request;
        db.prepare('INSERT OR IGNORE INTO account_threads (owner, id, mode, title) VALUES (?, ?, ?, ?)')
          .run(wallet, threadId, mode, prompt.slice(0, 130));
        const thread = db.prepare('SELECT mode FROM account_threads WHERE owner = ? AND id = ?').get(wallet, threadId);
        if (thread.mode !== mode) throw new HttpError(409, 'This conversation uses another mode.');
        db.prepare('INSERT INTO account_runs (job_id, owner, thread_id, prompt, attachment_name) VALUES (?, ?, ?, ?, ?)')
          .run(id, wallet, threadId, prompt, attachment?.name ?? null);
      }
      entry(wallet, id, 'reserve', credits, -credits);
      return { id, created: true };
    });
  }

  function finish(id, status, output = null) {
    return transaction(() => {
      const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
      if (job?.status !== 'pending') return false;
      const charge = status === 'complete' ? output?.usage?.credits : 0;
      if (!Number.isSafeInteger(charge) || charge < 0 || charge > job.reserved) {
        throw new Error('Provider usage exceeded the approved reservation.');
      }
      const refund = job.reserved - charge;
      db.prepare('UPDATE jobs SET status = ?, charged = ?, output = ? WHERE id = ?')
        .run(status, charge, output ? JSON.stringify(output) : null, id);
      if (charge) entry(job.wallet_id, id, 'charge', charge, 0);
      if (refund) {
        db.prepare('UPDATE wallets SET available = available + ? WHERE id = ?').run(refund, job.wallet_id);
        entry(job.wallet_id, id, 'refund', refund, refund);
      }
      return true;
    });
  }

  function getJob(wallet, id) {
    const row = db.prepare('SELECT id, mode, status, reserved, charged, output FROM jobs WHERE id = ? AND wallet_id = ?').get(id, wallet);
    if (!row) throw new HttpError(404, 'Run unavailable.');
    return { ...row, output: row.output ? JSON.parse(row.output) : null };
  }

  function recoverDemoJobs() {
    const pending = db.prepare("SELECT id FROM jobs WHERE status = 'pending'").all();
    for (const { id } of pending) finish(id, 'failed');
  }

  return {
    snapshot, authenticate, createSession, reserve, finish, getJob, recoverDemoJobs, collectAccountHistory,
    accountDb: { db, transaction, grantWallet },
    close: () => db.close(),
  };
}
