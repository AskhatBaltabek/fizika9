-- 2026-12-16: оқушылардың жеке кабинеті — сыныптар, оқушылар, сессиялар, әрекеттер
create table if not exists classes (
  id text primary key,
  name text not null,
  code text not null unique,
  teacher_email text,
  created_at text not null default (datetime('now'))
);

create table if not exists students (
  id text primary key,
  login text not null unique,
  name text not null,
  pass_hash text not null,
  class_id text references classes(id) on delete set null,
  avatar text not null default '',
  daily_goal integer not null default 3,
  failed integer not null default 0,
  locked_until integer not null default 0,
  created_at text not null default (datetime('now'))
);

create table if not exists student_sessions (
  token_hash text primary key,
  student_id text not null references students(id) on delete cascade,
  expires integer not null
);

-- Әр «Жауапты тексеру» — бір жазба; балды сервер қояды
create table if not exists attempts (
  id integer primary key autoincrement,
  student_id text not null references students(id) on delete cascade,
  task_id text not null,
  topic_id text,
  score real not null,
  max real not null,
  parts text not null default '[]',
  created_at integer not null
);
create index if not exists attempts_student on attempts(student_id, created_at);
