import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from './config.js';
import { now, type DB } from './db.js';
import { parseDisplayName } from './displayName.js';

export const SESSION_COOKIE = 'hub_session';

export interface SessionUser {
  id: number;
  username: string;
  isAdmin: boolean;
  /** UI language of the hub (de/en) */
  lang: string;
  /** date format of the hub (auto: by language, dmy. / dmy/ / ymd) */
  dateFormat: string;
  /** page tours of the web app (set when loaded from a session or token) */
  tours?: Tours;
  /** look of the web app: classic or space (set when loaded from a session or token) */
  theme?: Theme;
  /** whether the user has chosen a look; until then the web app presents the space look once */
  themeAsked?: boolean;
}

export const THEMES = ['classic', 'space'] as const;
export type Theme = (typeof THEMES)[number];
/** A look chosen at sign-up; anything else leaves it to the hub's introduction (null). */
export const signupTheme = (value: unknown): Theme | null => ((THEMES as readonly unknown[]).includes(value) ? (value as Theme) : null);

export interface Tours {
  enabled: boolean;
  seen: string[];
}
export const TOUR_ID = /^[a-z0-9-]{1,40}$/;
export const MAX_SEEN_TOURS = 100;

/** Parses users.tours defensively: invalid JSON or entries fall back to the defaults (enabled, nothing seen). */
export function parseTours(raw: string | null | undefined): Tours {
  const out: Tours = { enabled: true, seen: [] };
  try {
    const v = JSON.parse(raw ?? '{}');
    if (v && typeof v === 'object') {
      if (v.off === true) out.enabled = false;
      if (Array.isArray(v.seen)) {
        out.seen = [...new Set<string>(v.seen.filter((x: unknown): x is string => typeof x === 'string' && TOUR_ID.test(x)))].slice(-MAX_SEEN_TOURS);
      }
    }
  } catch {
    /* defaults */
  }
  return out;
}

/** Inverse of parseTours: `off` only when disabled, `seen` only when not empty. */
export function serializeTours(t: Tours): string {
  return JSON.stringify({ ...(t.enabled ? {} : { off: true }), ...(t.seen.length ? { seen: t.seen } : {}) });
}

export type AuthSource = 'cookie' | 'token' | null;

declare module 'fastify' {
  interface FastifyRequest {
    user: SessionUser | null;
    authSource: AuthSource;
    /** the Bearer token was created with write access (false for sessions and read-only tokens) */
    tokenWrite: boolean;
  }
}

export const API_TOKEN_PREFIX = 'hubpat_';
const MAX_API_TOKENS = 10;
const tokenLastUsed = new Map<string, number>();

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 256;

/** New passwords: 8–256 characters. The upper bound is checked before scrypt so a huge body cannot stall the process. */
export function checkPassword(raw: unknown): string {
  const password = String(raw ?? '');
  if (password.length < MIN_PASSWORD_LENGTH) throw new HttpError(400, 'password_too_short', 'Password must have at least 8 characters');
  if (password.length > MAX_PASSWORD_LENGTH) throw new HttpError(400, 'password_too_long', 'Password must have at most 256 characters');
  return password;
}

/** Login / old-password checks: refuse oversized strings before hashing. Short values still go through verify. */
export function passwordForVerify(raw: unknown): string {
  const password = String(raw ?? '');
  if (password.length > MAX_PASSWORD_LENGTH) throw new HttpError(400, 'password_too_long', 'Password must have at most 256 characters');
  return password;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;

/** Asynchronous (thread pool): login attempts must not block the server for the tens of ms scrypt takes. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltB64, hashB64] = stored.split('$');
  if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = await scryptAsync(password, Buffer.from(saltB64, 'base64'), expected.length);
  return timingSafeEqual(expected, actual);
}

/** Hash verified for unknown users so that login timing does not reveal which usernames exist. */
const DUMMY_HASH = hashPassword(randomBytes(16).toString('hex'));

/** Placeholders (`password_hash = ''`) and broken hashes must pay the same scrypt as unknown usernames. */
function usablePasswordHash(stored: string | undefined): string | undefined {
  return stored && stored.startsWith('scrypt$') ? stored : undefined;
}

export const verifyPasswordOrDummy = async (password: string, stored: string | undefined) => {
  const usable = usablePasswordHash(stored);
  return (await verifyPassword(password, usable ?? DUMMY_HASH)) && usable !== undefined;
};

/**
 * In-memory brute-force limit: max `limit` failed logins per key within `windowSec`. Logins count per IP and
 * username and, with a higher limit, per IP alone (rotating usernames). A login counts as failed from its start
 * (`loginFailed` before the password check, which waits for scrypt) and is taken back when it succeeds: attempts sent
 * side by side can't all pass the check before the first of them counts.
 */
const failures = new Map<string, { n: number; reset: number }>();
export function loginBlocked(key: string, limit = 10): boolean {
  const e = failures.get(key);
  if (e && e.reset <= now()) failures.delete(key);
  return (failures.get(key)?.n ?? 0) >= limit;
}
export function loginFailed(key: string, windowSec = 900) {
  const e = failures.get(key);
  if (!e || e.reset <= now()) failures.set(key, { n: 1, reset: now() + windowSec });
  else e.n++;
  if (failures.size > 10000) for (const [k, v] of failures) if (v.reset <= now()) failures.delete(k);
}
export const loginSucceeded = (key: string) => void failures.delete(key);
/** Takes back one attempt counted by `loginFailed` (it succeeded). */
export function loginRetracted(key: string) {
  const e = failures.get(key);
  if (!e) return;
  if (--e.n <= 0) failures.delete(key);
}

export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
/** Stored form of a secret token (sessions, API tokens, invite links): SHA-256, hex. */
export const tokenHash = sha256;

/** Flags of the session cookie; logout must send the same or some browsers keep the cookie. */
function sessionCookie(extra: { maxAge?: number } = {}) {
  return {
    path: config.basePath || '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: config.secureCookies,
    ...extra,
  };
}

export function createSession(db: DB, userId: number, reply: FastifyReply) {
  const token = randomToken();
  const expires = now() + config.sessionDays * 86400;
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now());
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), userId, expires);
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now(), userId);
  reply.setCookie(SESSION_COOKIE, token, sessionCookie({ maxAge: config.sessionDays * 86400 }));
}

export function destroySession(db: DB, req: FastifyRequest, reply: FastifyReply) {
  const token = req.cookies[SESSION_COOKIE];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  reply.clearCookie(SESSION_COOKIE, sessionCookie());
}

/** Ends all sessions of a user except the one of the current request. */
export function destroyOtherSessions(db: DB, userId: number, req: FastifyRequest) {
  const token = req.cookies[SESSION_COOKIE];
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(userId, token ? sha256(token) : '');
}

/** A non-admin user who belongs to no group anymore loses all sessions and API tokens. */
export function revokeAccessIfOrphaned(db: DB, userId: number) {
  const row = db.prepare('SELECT is_admin FROM users WHERE id = ?').get(userId) as { is_admin: number } | undefined;
  if (!row || row.is_admin) return;
  if (db.prepare('SELECT 1 FROM group_members WHERE user_id = ?').get(userId)) return;
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM api_tokens WHERE user_id = ?').run(userId);
}

type UserRow = { id: number; username: string; is_admin: number; lang: string; date_format: string; tours: string; theme: string; theme_asked: number };

function sessionUser(row: UserRow): SessionUser {
  return { id: row.id, username: row.username, isAdmin: !!row.is_admin, lang: row.lang, dateFormat: row.date_format, tours: parseTours(row.tours), theme: row.theme === 'space' ? 'space' : 'classic', themeAsked: !!row.theme_asked };
}

export function loadSessionUser(db: DB, req: FastifyRequest): SessionUser | null {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.is_admin, u.lang, u.date_format, u.tours, u.theme, u.theme_asked FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(sha256(token), now()) as UserRow | undefined;
  return row ? sessionUser(row) : null;
}

function loadBearerUser(db: DB, req: FastifyRequest): { user: SessionUser; write: boolean } | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token.startsWith(API_TOKEN_PREFIX)) return null;
  const hash = sha256(token);
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.is_admin, u.lang, u.date_format, u.tours, u.theme, u.theme_asked, t.id AS token_id, t.can_write FROM api_tokens t JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = ?`,
    )
    .get(hash) as (UserRow & { token_id: number; can_write: number }) | undefined;
  if (!row) return null;
  const t = now();
  const last = tokenLastUsed.get(hash) ?? 0;
  if (t - last >= 60) {
    tokenLastUsed.set(hash, t);
    db.prepare('UPDATE api_tokens SET last_used_at = ? WHERE id = ?').run(t, row.token_id);
    if (tokenLastUsed.size > 10000) {
      for (const [k, v] of tokenLastUsed) if (t - v > 3600) tokenLastUsed.delete(k);
    }
  }
  return { user: sessionUser(row), write: row.can_write === 1 };
}

/** Resolves the hub user from a Bearer API token or the session cookie. */
export function loadRequestUser(db: DB, req: FastifyRequest): { user: SessionUser | null; authSource: AuthSource; tokenWrite: boolean } {
  const bearer = loadBearerUser(db, req);
  if (bearer) return { user: bearer.user, authSource: 'token', tokenWrite: bearer.write };
  const cookie = loadSessionUser(db, req);
  return { user: cookie, authSource: cookie ? 'cookie' : null, tokenWrite: false };
}

/** Token management and other browser-only actions need a session cookie, not a Bearer token. */
export function requireCookieSession(req: FastifyRequest): SessionUser {
  const user = requireUser(req);
  if (req.authSource === 'token') throw new HttpError(403, 'session_required', 'Use the web app to manage account settings');
  return user;
}

export function createApiToken(
  db: DB,
  userId: number,
  name: string,
  write = false,
): { id: number; name: string; prefix: string; write: boolean; token: string; createdAt: number; lastUsedAt: null } {
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 64) throw new HttpError(400, 'token_name_invalid', 'Token name: 1–64 characters');
  const count = db.prepare('SELECT COUNT(*) FROM api_tokens WHERE user_id = ?').pluck().get(userId) as number;
  if (count >= MAX_API_TOKENS) throw new HttpError(400, 'token_limit', 'At most 10 API tokens per account');
  const token = API_TOKEN_PREFIX + randomToken(32);
  const prefix = token.slice(0, API_TOKEN_PREFIX.length + 8);
  const createdAt = now();
  const id = Number(
    db
      .prepare('INSERT INTO api_tokens (user_id, name, token_hash, prefix, can_write, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(userId, trimmed, sha256(token), prefix, write ? 1 : 0, createdAt)
      .lastInsertRowid,
  );
  return { id, name: trimmed, prefix, write, token, createdAt, lastUsedAt: null };
}

/**
 * Answered as `{ error, code }`: `code` is a stable key the web app translates,
 * `message` the English fallback (also what ends up in logs).
 */
/** An error answer `{ error, code }`; `extra` adds fields to it (e.g. the current state on a conflict). */
export class HttpError extends Error {
  constructor(public statusCode: number, public code: string, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export function requireUser(req: FastifyRequest): SessionUser {
  if (!req.user) throw new HttpError(401, 'not_logged_in', 'Not logged in');
  return req.user;
}

export function requireAdmin(req: FastifyRequest): SessionUser {
  const user = requireUser(req);
  if (!user.isAdmin) throw new HttpError(403, 'admin_only', 'Admins only');
  return user;
}

/**
 * Validates a username and checks that no other user has it (case-insensitive).
 * With `placeholdersOk`, only accounts with a password block the name (reserved usernames of placeholder members).
 */
export function checkUsername(db: DB, raw: unknown, exceptUserId = 0, placeholdersOk = false): string {
  const username = String(raw ?? '').trim();
  if (!/^[\w.\- ]{3,32}$/.test(username)) throw new HttpError(400, 'username_invalid', 'Username: 3–32 characters (letters, digits, . _ -)');
  const taken = placeholdersOk
    ? db.prepare("SELECT 1 FROM users WHERE username = ? AND id != ? AND password_hash != ''").get(username, exceptUserId)
    : db.prepare('SELECT 1 FROM users WHERE username = ? AND id != ?').get(username, exceptUserId);
  if (taken) throw new HttpError(409, 'username_taken', 'Username already taken');
  return username;
}

/**
 * Validates a hub display name. Empty or whitespace becomes null (the username is shown instead). Not unique.
 * Letters of any language (including umlauts), combining marks, digits, spaces, `. _ -`; no `@` (comment mentions)
 * and no control characters; at most 32 characters. Stored in Unicode NFC so `@mentions` and the online list match
 * what people type.
 */
export function checkDisplayName(raw: unknown): string | null {
  const parsed = parseDisplayName(raw);
  if (parsed.status === 'empty') return null;
  if (parsed.status === 'invalid') {
    throw new HttpError(400, 'display_name_invalid', 'Display name: 1–32 characters (letters, digits, spaces, . _ -), no @');
  }
  return parsed.name;
}

/** Creates the bootstrap admin on first start when configured and no user exists yet. */
export function bootstrapAdmin(db: DB, log: { info: (msg: string) => void }) {
  const { username, password } = config.adminBootstrap;
  if (!username || !password) return;
  const count = db.prepare('SELECT COUNT(*) FROM users').pluck().get() as number;
  if (count > 0) return;
  db.prepare('INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)').run(username, hashPassword(password));
  log.info(`bootstrap admin "${username}" created`);
}
