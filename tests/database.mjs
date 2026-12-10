// PGLITE_MODULE may point to the installed PGlite ES module entry.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { PGlite } = await import(
  process.env.PGLITE_MODULE || '@electric-sql/pglite'
);
const db = new PGlite();
await db.exec(
  "create schema auth; create table auth.users(id uuid primary key); create role authenticated;create role anon;create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.test_uid',true),'')::uuid $$;grant usage on schema auth to authenticated;",
);
await db.exec(
  await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'),
);
const a = crypto.randomUUID(),
  b = crypto.randomUUID();
await db.query('insert into auth.users values($1),($2)', [a, b]);
await db.exec('set role authenticated');
const login = (id) =>
  db.query("select set_config('request.test_uid',$1,false)", [id]);
const apply = async (o) =>
  (
    await db.query('select public.garden_apply($1::jsonb) as result', [
      JSON.stringify(o),
    ])
  ).rows[0].result;
const event = (kind, xp) => ({
  id: crypto.randomUUID(),
  at: Date.now(),
  kind,
  xp,
  key: 'test',
  name: '测试',
  group: '测试',
  sec: 0,
  subject: 'Java',
  note: '',
});
await login(a);
const x = event('earn', 30),
  y = event('earn', 10);
assert.deepEqual(await Promise.all([apply(x), apply(y)]), ['ok', 'ok']);
assert.equal(await apply(x), 'ok');
const spends = [event('spend', 30), event('spend', 30)];
assert.deepEqual((await Promise.all(spends.map(apply))).sort(), [
  'insufficient',
  'ok',
]);
assert.equal(
  await apply({ ...event('undo', 0), target: x.id }),
  'insufficient',
);
assert.equal(await apply({ ...event('undo', 0), target: spends[0].id }), 'ok');
const focus = { ...event('earn', 5), sec: 900 };
assert.equal(await apply(focus), 'ok');
assert.equal(await apply({ ...focus, id: crypto.randomUUID() }), 'overlap');
const cursor = (
  await db.query('select max(seq) as seq from public.garden_events')
).rows[0].seq;
const batch = [event('earn', 5), event('spend', 99999)];
await assert.rejects(
  db.query('select public.garden_restore($1,$2::jsonb)', [
    cursor,
    JSON.stringify(batch),
  ]),
);
assert.equal(
  (
    await db.query(
      'select count(*) as n from public.garden_events where id=$1',
      [batch[0].id],
    )
  ).rows[0].n,
  0,
);
await assert.rejects(db.query("select public.garden_restore(0,'[]'::jsonb)"));
await db.query('select public.garden_restore($1,$2::jsonb)', [
  cursor,
  JSON.stringify([event('earn', 9)]),
]);
await login(b);
assert.equal(
  (await db.query('select * from public.garden_events')).rows.length,
  0,
);
assert.equal(await apply({ ...event('undo', 0), target: x.id }), 'missing');
await assert.rejects(db.query('delete from public.garden_events'));
await db.close();
console.log(
  'PASS PostgreSQL schema, duplicate writes, balance guards, undo and RLS',
);
