// Оқушылар рейтингі: әр тапсырманың ең жақсы нәтижесі қосылады (барлық уақыт немесе осы апта).
// Көру үшін оқушы не мұғалім болып кіру керек. Оқушыға басқалардың аты қысқа көрсетіледі (Асел С.),
// мұғалімге — толық. Логин ешкімге берілмейді.
import { currentStudent } from './student.js';
import { currentTeacher } from './auth.js';

const TZ_MS = 5 * 3600e3; // Қазақстан уақыты (UTC+5)

// Осы аптаның дүйсенбісі, 00:00 (Қазақстан уақыты бойынша)
function weekStart(now = Date.now()) {
  const local = new Date(now + TZ_MS);
  const day = (local.getUTCDay() + 6) % 7; // 0 = дүйсенбі
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - day) - TZ_MS;
}

const shortName = name => {
  const [first = '', second = ''] = String(name).trim().split(/\s+/);
  return second ? `${first} ${second[0]}.` : first;
};

export async function handleRating(request, env, json) {
  const [student, teacher] = await Promise.all([currentStudent(request, env), currentTeacher(request, env)]);
  if (!student && !teacher) return json({ error: 'unauthorized', message: 'Рейтингті көру үшін кіріңіз.' }, 401);

  const period = new URL(request.url).searchParams.get('period') === 'week' ? 'week' : 'all';
  const since = period === 'week' ? weekStart() : 0;

  // Тек бар тапсырмалар саналады (мұғалім өшірген тапсырманың балы есептелмейді)
  const [{ results: rows }, { results: classes }] = await env.DB.batch([
    env.DB.prepare(`
      select s.id, s.name, s.avatar, s.class_id, c.name as class_name,
             count(b.task_id) as tasks, coalesce(sum(b.score), 0) as points, coalesce(sum(b.mx), 0) as tried_max, max(b.last) as last
      from students s
      left join classes c on c.id = s.class_id
      left join (
        select a.student_id, a.task_id, max(a.score) as score, max(a.max) as mx, max(a.created_at) as last
        from attempts a join tasks t on t.id = a.task_id
        where a.created_at >= ?
        group by a.student_id, a.task_id
      ) b on b.student_id = s.id
      group by s.id`).bind(since),
    env.DB.prepare('select id, name from classes order by name'),
  ]);

  const active = rows.filter(r => r.tasks > 0)
    .sort((a, b) => b.points - a.points || b.tasks - a.tasks || (a.last || 0) - (b.last || 0) || a.name.localeCompare(b.name));

  return json({
    period,
    since,
    viewer: student ? { kind: 'student', id: student.id, classId: student.class_id } : { kind: 'teacher' },
    classes: classes.filter(c => rows.some(r => r.class_id === c.id)),
    rows: active.map(r => ({
      id: r.id,
      name: teacher || r.id === student?.id ? r.name : shortName(r.name),
      avatar: r.avatar || '',
      classId: r.class_id,
      className: r.class_name || '',
      points: Math.round(r.points * 10) / 10,
      tasks: r.tasks,
      quality: r.tried_max ? Math.round(r.points / r.tried_max * 100) : 0,
      last: r.last,
    })),
    // Әлі тапсырма орындамағандар (сынып бойынша сүзу үшін)
    idle: rows.filter(r => !r.tasks).map(r => r.class_id || ''),
  });
}
