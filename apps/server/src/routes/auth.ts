import type { FastifyInstance } from 'fastify';
import {
  checkDisplayName, checkPassword, checkUsername, createApiToken, createSession, destroyOtherSessions, destroySession, hashPassword, HttpError, loginBlocked, loginFailed,
  loginRetracted, loginSucceeded, MAX_SEEN_TOURS, parseTours, passwordForVerify, requireCookieSession, requireUser, serializeTours, signupTheme, THEMES, TOUR_ID, verifyPassword,
  tokenHash, verifyPasswordOrDummy,
} from '../auth.js';
import { now, type DB } from '../db.js';
import { events } from '../events.js';
import { fleetShare, SHARE_MISSIONS } from '../repo/fleets.js';
import { fleetSavePresets, parseFleetSavePresets, setFleetSavePresets } from '../repo/fleetsavePresets.js';
import { messageShare } from '../repo/messages.js';
import { shareActivityEnabled, shareSyncsEnabled, showOnlineEnabled } from '../repo/presence.js';
import { mergeUser } from '../repo/members.js';

/** Hub name or presence of this user changed: alliance lists and the online list reload. */
export function publishIdentity(db: DB, userId: number) {
  for (const g of db.prepare('SELECT group_id FROM group_members WHERE user_id = ?').pluck().all(userId) as number[]) {
    events.publish(g, { type: 'data', tables: ['group_members'] });
    events.refreshPresence(g);
  }
}

/** Failed logins per IP (any username) within the window; the per-username limit is 10. */
const IP_LIMIT = 30;
/** Access requests per IP and hour, and open requests in total. */
const ACCESS_REQUESTS_PER_IP = 5;
const MAX_ACCESS_REQUESTS = 100;

/** Wrong current passwords per account (changing password or username) within the window, like logins per username. */
const OWN_PASSWORD_LIMIT = 10;

export function authRoutes(app: FastifyInstance, db: DB) {
  /**
   * Checks the signed-in user's current password before a change. Limited per account (not per IP): a stolen session
   * must not be usable to try out the password. Counted from the start like logins; a correct one clears the count.
   */
  async function checkOwnPassword(userId: number, password: unknown, code: string, message: string) {
    const key = `own-password|${userId}`;
    if (loginBlocked(key, OWN_PASSWORD_LIMIT)) throw new HttpError(429, 'too_many_attempts', 'Too many failed attempts, please try again later');
    loginFailed(key);
    const hash = db.prepare('SELECT password_hash FROM users WHERE id = ?').pluck().get(userId) as string;
    if (!(await verifyPassword(passwordForVerify(password), hash))) throw new HttpError(400, code, message);
    loginSucceeded(key);
  }

  app.post<{ Body: { username: string; password: string } }>('/api/auth/login', async (req, reply) => {
    const { username, password } = req.body ?? ({} as never);
    const key = `${req.ip}|${String(username ?? '').toLowerCase()}`;
    const ipKey = `${req.ip}|`;
    if (loginBlocked(key) || loginBlocked(ipKey, IP_LIMIT)) throw new HttpError(429, 'too_many_attempts', 'Too many failed attempts, please try again later');
    // counted before the password check (scrypt runs while other requests come in), taken back on success
    loginFailed(key);
    loginFailed(ipKey);
    const user = db.prepare('SELECT id, password_hash FROM users WHERE username = ?').get(String(username ?? '')) as
      | { id: number; password_hash: string }
      | undefined;
    if (!(await verifyPasswordOrDummy(passwordForVerify(password), user?.password_hash)) || !user) {
      throw new HttpError(401, 'login_failed', 'Wrong username or password');
    }
    loginSucceeded(key);
    loginRetracted(ipKey);
    createSession(db, user.id, reply);
    return { ok: true };
  });

  app.post('/api/auth/logout', async (req, reply) => {
    destroySession(db, req, reply);
    return { ok: true };
  });

  app.get('/api/auth/tokens', async (req) => {
    const user = requireCookieSession(req);
    return db
      .prepare('SELECT id, name, prefix, can_write, created_at AS createdAt, last_used_at AS lastUsedAt FROM api_tokens WHERE user_id = ? ORDER BY created_at DESC')
      .all(user.id)
      .map((r) => {
        const { can_write, ...row } = r as { can_write: number } & Record<string, unknown>;
        return { ...row, write: can_write === 1 };
      });
  });

  app.post<{ Body: { name?: string; write?: boolean } }>('/api/auth/tokens', async (req) => {
    const user = requireCookieSession(req);
    // read-only unless write access is asked for explicitly
    return createApiToken(db, user.id, String(req.body?.name ?? 'API'), req.body?.write === true);
  });

  app.delete<{ Params: { id: string } }>('/api/auth/tokens/:id', async (req) => {
    const user = requireCookieSession(req);
    const id = Number(req.params.id);
    const row = db.prepare('SELECT id FROM api_tokens WHERE id = ? AND user_id = ?').get(id, user.id);
    if (!row) throw new HttpError(404, 'token_not_found', 'Token not found');
    db.prepare('DELETE FROM api_tokens WHERE id = ?').run(id);
    return { ok: true };
  });

  app.get('/api/auth/me', async (req) => {
    if (!req.user) return { user: null, groups: [], defaultUniverse: null };
    const groups = db
      .prepare(
        `SELECT g.id, g.name, g.tag, m.role, u.slug AS universe, u.name AS universe_name, u.starts_at AS universe_starts_at, u.ended_at AS universe_ended_at
         FROM group_members m JOIN groups g ON g.id = m.group_id JOIN universes u ON u.id = g.universe_id
         WHERE m.user_id = ? ORDER BY u.slug, g.name`,
      )
      .all(req.user.id);
    const defaultUniverse = (db.prepare('SELECT slug FROM universes WHERE is_default = 1').pluck().get() as string | undefined) ?? null;
    return { user: req.user, groups, defaultUniverse };
  });

  app.post<{ Body: { oldPassword: string; newPassword: string } }>('/api/auth/password', async (req) => {
    const user = requireUser(req);
    const { oldPassword, newPassword } = req.body ?? ({} as never);
    await checkOwnPassword(user.id, oldPassword, 'old_password_wrong', 'Old password wrong');
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(checkPassword(newPassword)), user.id);
    destroyOtherSessions(db, user.id, req);
    db.prepare('DELETE FROM api_tokens WHERE user_id = ?').run(user.id);
    return { ok: true };
  });

  app.post<{ Body: { username: string; password: string } }>('/api/auth/username', async (req) => {
    const user = requireUser(req);
    await checkOwnPassword(user.id, req.body?.password, 'password_wrong', 'Wrong password');
    const username = checkUsername(db, req.body?.username, user.id);
    db.prepare('UPDATE users SET username = ? WHERE id = ?').run(username, user.id);
    return { ok: true, username };
  });

  /** Hub display name (what others see in the online list and comments); empty falls back to the username. */
  app.get('/api/auth/display-name', async (req) => {
    const user = requireUser(req);
    const displayName = (db.prepare('SELECT display_name FROM users WHERE id = ?').pluck().get(user.id) as string | null) ?? null;
    return { displayName };
  });

  app.post<{ Body: { displayName?: string | null } }>('/api/auth/display-name', async (req) => {
    const user = requireUser(req);
    const displayName = checkDisplayName(req.body?.displayName);
    db.prepare('UPDATE users SET display_name = ? WHERE id = ?').run(displayName, user.id);
    publishIdentity(db, user.id);
    return { displayName };
  });

  app.post<{ Body: { lang: string } }>('/api/auth/lang', async (req) => {
    const user = requireUser(req);
    const lang = String(req.body?.lang ?? '');
    if (lang !== 'de' && lang !== 'en') throw new HttpError(400, 'lang_invalid', 'Invalid language');
    db.prepare('UPDATE users SET lang = ? WHERE id = ?').run(lang, user.id);
    return { ok: true, lang };
  });

  app.post<{ Body: { dateFormat: string } }>('/api/auth/date-format', async (req) => {
    const user = requireUser(req);
    const dateFormat = String(req.body?.dateFormat ?? '');
    if (!['auto', 'dmy.', 'dmy/', 'ymd'].includes(dateFormat)) throw new HttpError(400, 'date_format_invalid', 'Invalid date format');
    db.prepare('UPDATE users SET date_format = ? WHERE id = ?').run(dateFormat, user.id);
    return { ok: true, dateFormat };
  });

  /** Look of the hub (classic or space), the same on every device; also the answer to the hub's introduction of it. */
  app.post<{ Body: { theme: string } }>('/api/auth/theme', async (req) => {
    const user = requireUser(req);
    const theme = String(req.body?.theme ?? '');
    if (!(THEMES as readonly string[]).includes(theme)) throw new HttpError(400, 'theme_invalid', 'Invalid theme');
    db.prepare('UPDATE users SET theme = ?, theme_asked = 1 WHERE id = ?').run(theme, user.id);
    return { ok: true, theme };
  });

  /** Page tours: switch them on/off, mark one as seen, or forget all seen tours. */
  app.post<{ Body: { enabled?: unknown; seen?: unknown; reset?: unknown } }>('/api/auth/tours', async (req) => {
    const user = requireUser(req);
    const { enabled, seen, reset } = req.body ?? {};
    const valid =
      (enabled !== undefined || seen !== undefined || reset !== undefined) &&
      (enabled === undefined || typeof enabled === 'boolean') &&
      (seen === undefined || (typeof seen === 'string' && TOUR_ID.test(seen))) &&
      (reset === undefined || reset === true);
    if (!valid) throw new HttpError(400, 'tours_invalid', 'Invalid tour settings');
    const row = db.prepare('SELECT tours FROM users WHERE id = ?').get(user.id) as { tours: string } | undefined;
    const tours = parseTours(row?.tours);
    if (reset) tours.seen = [];
    if (typeof seen === 'string' && !tours.seen.includes(seen)) tours.seen = [...tours.seen, seen].slice(-MAX_SEEN_TOURS);
    if (typeof enabled === 'boolean') tours.enabled = enabled;
    db.prepare('UPDATE users SET tours = ? WHERE id = ?').run(serializeTours(tours), user.id);
    return tours;
  });

  /** Offline window presets of the fleet save planner, the same on every device; null until changed. */
  app.get('/api/auth/fleetsave-presets', async (req) => ({ presets: fleetSavePresets(db, requireUser(req).id) }));

  app.post<{ Body: { presets?: unknown } }>('/api/auth/fleetsave-presets', async (req) => {
    const user = requireUser(req);
    const presets = parseFleetSavePresets(req.body?.presets);
    if (!presets) throw new HttpError(400, 'presets_invalid', 'Invalid presets');
    setFleetSavePresets(db, user.id, presets);
    return { presets };
  });

  /** Which fleet movements the user shares with the other members of their groups. */
  app.get('/api/auth/fleet-share', async (req) => fleetShare(db, requireUser(req).id));

  app.post<{ Body: { enabled?: boolean; hidden?: number[]; history?: boolean } }>('/api/auth/fleet-share', async (req) => {
    const user = requireUser(req);
    const hidden = Array.isArray(req.body?.hidden) ? [...new Set(req.body.hidden.map(Number))].filter((m) => SHARE_MISSIONS.includes(m)).sort((a, b) => a - b) : [];
    const share = { enabled: req.body?.enabled !== false, hidden, history: req.body?.history !== false };
    db.prepare('UPDATE users SET fleet_share = ? WHERE id = ?').run(JSON.stringify(share), user.id);
    // the others see more or fewer fleets now
    for (const g of db.prepare('SELECT group_id FROM group_members WHERE user_id = ?').pluck().all(user.id) as number[]) {
      events.publish(g, { type: 'data', tables: ['fleets'], userId: user.id });
    }
    return share;
  });

  /** Whether the user shares their player messages with the other members of their groups. */
  app.get('/api/auth/message-share', async (req) => ({ enabled: messageShare(db, requireUser(req).id) }));

  app.post<{ Body: { enabled?: boolean } }>('/api/auth/message-share', async (req) => {
    const user = requireUser(req);
    const enabled = req.body?.enabled === true;
    db.prepare('UPDATE users SET message_share = ? WHERE id = ?').run(enabled ? 1 : 0, user.id);
    for (const g of db.prepare('SELECT group_id FROM group_members WHERE user_id = ?').pluck().all(user.id) as number[]) {
      events.publish(g, { type: 'data', tables: ['player_messages'], userId: user.id });
    }
    return { enabled };
  });

  /** Whether other members see this user as online in the hub (global admins always see the real status). */
  app.get('/api/auth/show-online', async (req) => ({ enabled: showOnlineEnabled(db, requireUser(req).id) }));

  app.post<{ Body: { enabled?: boolean } }>('/api/auth/show-online', async (req) => {
    const user = requireUser(req);
    const enabled = req.body?.enabled !== false;
    db.prepare('UPDATE users SET show_online = ? WHERE id = ?').run(enabled ? 1 : 0, user.id);
    for (const g of db.prepare('SELECT group_id FROM group_members WHERE user_id = ?').pluck().all(user.id) as number[]) {
      events.refreshPresence(g);
    }
    return { enabled };
  });

  /** Whether other members see which page this user is on (global admins always do). */
  app.get('/api/auth/share-activity', async (req) => ({ enabled: shareActivityEnabled(db, requireUser(req).id) }));

  app.post<{ Body: { enabled?: boolean } }>('/api/auth/share-activity', async (req) => {
    const user = requireUser(req);
    const enabled = req.body?.enabled !== false;
    db.prepare('UPDATE users SET share_activity = ? WHERE id = ?').run(enabled ? 1 : 0, user.id);
    for (const g of db.prepare('SELECT group_id FROM group_members WHERE user_id = ?').pluck().all(user.id) as number[]) {
      events.refreshPresence(g);
    }
    return { enabled };
  });

  /** Whether the other members get a hint naming this user when the user syncs something. */
  app.get('/api/auth/share-syncs', async (req) => ({ enabled: shareSyncsEnabled(db, requireUser(req).id) }));

  app.post<{ Body: { enabled?: boolean } }>('/api/auth/share-syncs', async (req) => {
    const user = requireUser(req);
    const enabled = req.body?.enabled !== false;
    db.prepare('UPDATE users SET share_syncs = ? WHERE id = ?').run(enabled ? 1 : 0, user.id);
    return { enabled };
  });

  /**
   * Request for access without an invite: username and password wait (hashed) until a global admin assigns the
   * request to a placeholder member (admin.ts). Public, so limited per IP and in total.
   */
  app.post<{ Body: { username?: string; password?: string; message?: string; lang?: string } }>('/api/access-requests', async (req) => {
    const key = `access|${req.ip}`;
    if (loginBlocked(key, ACCESS_REQUESTS_PER_IP)) throw new HttpError(429, 'too_many_attempts', 'Too many requests, please try again later');
    const username = checkUsername(db, req.body?.username, 0, true);
    const password = checkPassword(req.body?.password);
    const message = String(req.body?.message ?? '').trim();
    if (!message) throw new HttpError(400, 'message_missing', 'Message missing');
    if (message.length > 500) throw new HttpError(400, 'message_too_long', 'Message: at most 500 characters');
    if (db.prepare('SELECT 1 FROM access_requests WHERE username = ?').get(username)) throw new HttpError(409, 'username_taken', 'Username already taken');
    if ((db.prepare('SELECT COUNT(*) FROM access_requests').pluck().get() as number) >= MAX_ACCESS_REQUESTS) {
      throw new HttpError(429, 'too_many_requests', 'Too many open requests, please try again later');
    }
    loginFailed(key, 3600);
    const id = db.prepare('INSERT INTO access_requests (username, password_hash, lang, message, created_at) VALUES (?, ?, ?, ?, ?)').run(
      username,
      hashPassword(password),
      req.body?.lang === 'en' ? 'en' : 'de',
      message,
      now(),
    ).lastInsertRowid;
    // the global admins hear about it on the bell (admin page) and, when set up, by push and Discord
    const request = { id: Number(id), username, message };
    for (const service of [app.push, app.discord]) service.notifyAccessRequest(request).catch((err) => req.log.warn({ err }, 'access request notification failed'));
    return { ok: true };
  });

  /** Invite info for the registration form. */
  app.get<{ Params: { token: string } }>('/api/invites/:token', async (req) => {
    const inv = openInvite(db, req.params.token);
    const group = inv.group_id
      ? db.prepare('SELECT g.name, u.name AS universe FROM groups g JOIN universes u ON u.id = g.universe_id WHERE g.id = ?').get(inv.group_id)
      : null;
    let member: { name: string } | undefined;
    let recovery = false;
    let username: string | undefined;
    if (inv.user_id) {
      const user = db.prepare('SELECT username, password_hash FROM users WHERE id = ?').get(inv.user_id) as
        | { username: string; password_hash: string }
        | undefined;
      if (!user) throw new HttpError(404, 'invite_invalid', 'Invite invalid or expired');
      recovery = user.password_hash !== '';
      username = user.username;
      const row = db
        .prepare('SELECT ingame_name FROM group_members WHERE group_id = ? AND user_id = ?')
        .get(inv.group_id, inv.user_id) as { ingame_name: string | null } | undefined;
      if (row?.ingame_name) member = { name: row.ingame_name };
    }
    return { group, role: inv.role, expiresAt: inv.expires_at, member, recovery, username };
  });

  /**
   * Accepts an invite: creates an account (username + password) or, when logged in,
   * adds the current account to the invite's group.
   */
  app.post<{ Params: { token: string }; Body: { username?: string; password?: string; lang?: string; theme?: string } }>('/api/invites/:token/accept', async (req, reply) => {
    const inv = openInvite(db, req.params.token);
    let userId = req.user?.id;
    let newSession = false;
    /** look chosen in the sign-up form (new accounts only) */
    const theme = signupTheme(req.body?.theme);
    const setTheme = (id: number) => {
      if (theme) db.prepare('UPDATE users SET theme = ?, theme_asked = 1 WHERE id = ?').run(theme, id);
    };
    db.transaction(() => {
      if (inv.user_id) {
        const hash = db.prepare('SELECT password_hash FROM users WHERE id = ?').pluck().get(inv.user_id) as string | undefined;
        if (hash === undefined) throw new HttpError(404, 'invite_invalid', 'Invite invalid or expired');
        if (hash === '') {
          if (userId) {
            mergeUser(db, inv.user_id, userId);
          } else {
            const username = checkUsername(db, req.body?.username, inv.user_id);
            const password = checkPassword(req.body?.password);
            db.prepare('UPDATE users SET username = ?, password_hash = ?, lang = ? WHERE id = ?').run(
              username,
              hashPassword(password),
              req.body?.lang === 'en' ? 'en' : 'de',
              inv.user_id,
            );
            setTheme(inv.user_id);
            userId = inv.user_id;
            newSession = true;
          }
        } else {
          if (userId && userId !== inv.user_id) {
            throw new HttpError(403, 'invite_wrong_account', 'Log out and open the link again, or use the account this link is for');
          }
          const password = checkPassword(req.body?.password);
          db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), inv.user_id);
          // a recovered account may have been taken over: end its other sessions and revoke its API tokens
          if (req.user) destroyOtherSessions(db, inv.user_id, req);
          else db.prepare('DELETE FROM sessions WHERE user_id = ?').run(inv.user_id);
          db.prepare('DELETE FROM api_tokens WHERE user_id = ?').run(inv.user_id);
          userId = inv.user_id;
          if (!req.user?.id) newSession = true;
        }
      } else {
        if (!userId) {
          const username = checkUsername(db, req.body?.username);
          const password = checkPassword(req.body?.password);
          userId = Number(
            db
              .prepare('INSERT INTO users (username, password_hash, is_admin, lang) VALUES (?, ?, 0, ?)')
              .run(username, hashPassword(password), req.body?.lang === 'en' ? 'en' : 'de').lastInsertRowid,
          );
          setTheme(userId);
          newSession = true;
        }
        if (inv.group_id) {
          db.prepare('INSERT OR IGNORE INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)').run(inv.group_id, userId, inv.role);
        }
      }
      db.prepare('UPDATE invites SET used_by = ?, used_at = ? WHERE token = ?').run(userId, now(), inv.token);
    })();
    if (newSession) createSession(db, userId!, reply);
    if (inv.group_id) events.publish(inv.group_id, { type: 'data', tables: ['group_members'] });
    return { ok: true };
  });
}

type InviteRow = { token: string; group_id: number | null; role: string; expires_at: number; used_at: number | null; user_id: number | null };

/** The open invite of a link (stored as its hash). */
function openInvite(db: DB, token: string): InviteRow {
  const inv = db.prepare('SELECT * FROM invites WHERE token = ?').get(tokenHash(token)) as InviteRow | undefined;
  if (!inv || inv.used_at || inv.expires_at < now()) throw new HttpError(404, 'invite_invalid', 'Invite invalid or expired');
  return inv;
}
