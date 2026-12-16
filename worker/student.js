// Оқушының жеке кабинеті: сынып коды арқылы тіркелу, кіру, прогресс, баптаулар.
// Балдарды тек сервер жазады (/api/check кезінде), оқушы оларды өзгерте алмайды.
import { sha256, hashPassword, verifyPassword } from './auth.js';

const SESSION_DAYS = 60;
const MAX_FAILED = 8;
const LOCK_MINUTES = 15;
const now = () => Date.now();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

export const normLogin = s => String(s || '').trim().toLowerCase();
export const normClassCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const okLogin = s => /^[a-z0-9][a-z0-9._-]{2,29}$/.test(s);
const okPassword = p => typeof p === 'string' && p.length >= 6 && p.length <= 200;
const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);
const AVATARS = ['', '🧑‍🎓', '👩‍🎓', '👨‍🎓', '🧑‍🔬', '👩‍🔬', '🚀', '⚛️', '🔭', '🦊', '🐱', '🐼', '🦉', '⭐'];

const cookie = (token, maxAge) => `ssid=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
const readToken = request => /(?:^|;\s*)ssid=([0-9a-f]{64})/.exec(request.headers.get('cookie') || '')?.[1];

async function startSession(env, studentId) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.batch([
    env.DB.prepare('delete from student_sessions where expires < ?').bind(now()),
    env.DB.prepare('insert into student_sessions (token_hash, student_id, expires) values (?, ?, ?)')
      .bind(await sha256(token), studentId, now() + SESSION_DAYS * 864e5),
  ]);
  return cookie(token, SESSION_DAYS * 86400);
}

export async function currentStudent(request, env) {
  const token = readToken(request);
  if (!token) return null;
  return env.DB.prepare(`select s.id, s.login, s.name, s.avatar, s.daily_goal, s.class_id, c.name as class_name
    from student_sessions ss join students s on s.id = ss.student_id left join classes c on c.id = s.class_id
    where ss.token_hash = ? and ss.expires > ?`).bind(await sha256(token), now()).first();
}

const publicMe = s => ({ id: s.id, login: s.login, name: s.name, avatar: s.avatar, goal: s.daily_goal, className: s.class_name || '' });

// /api/check кезінде шақырылады: оқушы кірген болса, әрекетті сақтаймыз
export async function recordAttempt(request, env, task, grade) {
  try {
    const s = await currentStudent(request, env);
    if (!s) return false;
    await env.DB.prepare('insert into attempts (student_id, task_id, topic_id, score, max, parts, created_at) values (?, ?, ?, ?, ?, ?, ?)')
      .bind(s.id, task.id, task.topic_id || null, grade.score, grade.max, JSON.stringify(grade.results.map(r => r.points)), now()).run();
    return true;
  } catch (e) { console.log('record attempt error', e.message); return false; }
}

const locked = t => t && t.locked_until > now();
const LOCK_MSG = `Тым көп қате әрекет. ${LOCK_MINUTES} минуттан кейін қайталаңыз.`;

export async function handleStudent(path, request, env, body, json) {
  const DB = env.DB;

  if (path === '/api/student/register') {
    const name = cleanName(body.name), login = normLogin(body.login), code = normClassCode(body.classCode);
    if (name.length < 2) return json({ error: 'name', message: 'Атыңды жаз (кемінде 2 әріп).' }, 400);
    if (!okLogin(login)) return json({ error: 'login', message: 'Логин 3–30 таңба: латын әріптері, сандар, нүкте, сызықша.' }, 400);
    if (!okPassword(body.password)) return json({ error: 'weak', message: 'Құпиясөз кемінде 6 таңбадан тұруы керек.' }, 400);
    const cls = code && await DB.prepare('select id, name from classes where code = ?').bind(code).first();
    if (!cls) return json({ error: 'class', message: 'Сынып коды табылмады. Оны мұғаліміңнен сұра.' }, 400);
    if (await DB.prepare('select 1 from students where login = ?').bind(login).first()) {
      return json({ error: 'taken', message: 'Бұл логин бос емес, басқасын ойлап тап.' }, 409);
    }
    const id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await DB.prepare('insert into students (id, login, name, pass_hash, class_id) values (?, ?, ?, ?, ?)')
      .bind(id, login, name, await hashPassword(body.password), cls.id).run();
    return json({ me: { id, login, name, avatar: '', goal: 3, className: cls.name } }, 200, { 'set-cookie': await startSession(env, id) });
  }

  if (path === '/api/student/login') {
    const login = normLogin(body.login);
    const t = await DB.prepare('select id, pass_hash, failed, locked_until from students where login = ?').bind(login).first();
    if (locked(t)) return json({ error: 'locked', message: LOCK_MSG }, 429);
    if (!t || !await verifyPassword(String(body.password || ''), t.pass_hash)) {
      if (t) {
        const failed = t.failed + 1;
        await DB.prepare('update students set failed = ?, locked_until = ? where id = ?')
          .bind(failed >= MAX_FAILED ? 0 : failed, failed >= MAX_FAILED ? now() + LOCK_MINUTES * 6e4 : 0, t.id).run();
      }
      return json({ error: 'bad_credentials', message: 'Логин немесе құпиясөз қате.' }, 401);
    }
    await DB.prepare('update students set failed = 0, locked_until = 0 where id = ?').bind(t.id).run();
    const s = await DB.prepare('select s.*, c.name as class_name from students s left join classes c on c.id = s.class_id where s.id = ?').bind(t.id).first();
    return json({ me: publicMe(s) }, 200, { 'set-cookie': await startSession(env, t.id) });
  }

  if (path === '/api/student/logout') {
    const token = readToken(request);
    if (token) await DB.prepare('delete from student_sessions where token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  }

  const s = await currentStudent(request, env);
  if (!s) return json({ error: 'unauthorized' }, 401);

  if (path === '/api/student/me') return json({ me: publicMe(s) });

  // Барлық әрекеттер: [taskId, topicId, score, max, parts, at] — кабинет пен прогресс осыдан есептеледі
  if (path === '/api/student/progress') {
    const { results } = await DB.prepare('select task_id, topic_id, score, max, parts, created_at from attempts where student_id = ? order by created_at')
      .bind(s.id).all();
    return json({ attempts: results.map(r => [r.task_id, r.topic_id, r.score, r.max, JSON.parse(r.parts || '[]'), r.created_at]) });
  }

  if (path === '/api/student/settings') {
    const name = body.name !== undefined ? cleanName(body.name) : s.name;
    if (name.length < 2) return json({ error: 'name', message: 'Атыңды жаз (кемінде 2 әріп).' }, 400);
    const avatar = body.avatar !== undefined ? (AVATARS.includes(body.avatar) ? body.avatar : s.avatar) : s.avatar;
    const goal = body.goal !== undefined ? Math.max(1, Math.min(10, Math.round(Number(body.goal)) || 3)) : s.daily_goal;
    const stmts = [DB.prepare('update students set name = ?, avatar = ?, daily_goal = ? where id = ?').bind(name, avatar, goal, s.id)];
    if (body.newPassword !== undefined) {
      if (!okPassword(body.newPassword)) return json({ error: 'weak', message: 'Жаңа құпиясөз кемінде 6 таңбадан тұруы керек.' }, 400);
      const row = await DB.prepare('select pass_hash from students where id = ?').bind(s.id).first();
      if (!await verifyPassword(String(body.currentPassword || ''), row.pass_hash)) return json({ error: 'bad_credentials', message: 'Қазіргі құпиясөз қате.' }, 400);
      stmts.push(DB.prepare('update students set pass_hash = ? where id = ?').bind(await hashPassword(body.newPassword), s.id));
    }
    await DB.batch(stmts);
    return json({ me: { ...publicMe(s), name, avatar, goal } });
  }

  return json({ error: 'not found' }, 404);
}

export { AVATARS };
