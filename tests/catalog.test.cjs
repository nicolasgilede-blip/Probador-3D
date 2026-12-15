const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

// PostgreSQL local. Solo se simulan los roles y la identidad que aporta Supabase Auth.
let db;
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
const shopA = '10000000-0000-4000-8000-000000000001';
const shopB = '10000000-0000-4000-8000-000000000002';
const item = '20000000-0000-4000-8000-000000000001';
before(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users values ('${a}'), ('${b}');
  `);
  const sql = readFileSync(join(__dirname, '../supabase/migrations/202612150001_catalog.sql'), 'utf8');
  if (sql.trim()) await db.exec(sql);
  await db.exec(`
    set role authenticated;
    set request.jwt.claim.sub = '${a}';
    insert into public.tryon_shops(id, slug, name, whatsapp, published)
      values ('${shopA}', 'tienda-a', 'Tienda A', '12025550147', true);
    insert into public.tryon_garments(id, shop_id, name, price, published)
      values ('${item}', '${shopA}', 'Camisa', 120000, true);
    insert into public.tryon_garments(shop_id, name) values ('${shopA}', 'Borrador');
    set request.jwt.claim.sub = '${b}';
    insert into public.tryon_shops(id, slug, name, whatsapp)
      values ('${shopB}', 'tienda-b', 'Tienda B', '12025550148');
    set role service_role;
    insert into public.tryon_events(shop_id, garment_id, kind) values ('${shopA}', '${item}', 'fit');
  `);
});
after(async () => db?.close());

test('El comercio B no puede leer ni modificar el panel, eventos o prendas de A', async () => {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${b}'`);
  assert.deepEqual((await db.query('select slug from tryon_shops')).rows, [{slug:'tienda-b'}]);
  assert.equal((await db.query('select * from tryon_events')).rows.length, 0);
  assert.equal((await db.query('select * from tryon_garments')).rows.length, 0);
  assert.equal((await db.query("update tryon_garments set name = 'Error' returning id")).rows.length, 0);
  await assert.rejects(db.query("insert into tryon_garments(shop_id,name) values ($1,'Otra')", [shopA]), {code:'42501'});
  await assert.rejects(db.query('update tryon_shops set owner_id=$1', [a]), {code:'42501'});
  await db.exec(`set request.jwt.claim.sub = '${a}'`);
  assert.equal((await db.query('select * from tryon_events')).rows.length, 1);
  assert.equal((await db.query('select * from tryon_garments')).rows.length, 2);
});

test('Una visita por enlace solo devuelve prendas publicadas y ninguna identidad privada', async () => {
  await db.exec("set role anon; set request.jwt.claim.sub = ''");
  await assert.rejects(db.query('select * from tryon_shops'), {code:'42501'});
  await assert.rejects(db.query('select * from tryon_garments'), {code:'42501'});
  await assert.rejects(db.query('select * from tryon_events'), {code:'42501'});
  const lookup = async slug => (await db.query('select public.tryon_catalog($1) as data', [slug])).rows[0].data;
  assert.equal(await lookup('tienda-b'), null);
  const result = await lookup('tienda-a');
  assert.equal(result.name, 'Tienda A');
  assert.deepEqual(result.garments.map(g => g.name), ['Camisa']);
  assert.ok(!JSON.stringify(result).includes(a));
  assert.ok(!JSON.stringify(result).includes('owner_id'));
});

test('Los eventos no se pueden falsificar desde el navegador ni asociar a otra tienda', async () => {
  const insert = (shop) => db.query("insert into tryon_events(shop_id,garment_id,kind) values ($1,$2,'fit')", [shop,item]);
  await db.exec('set role anon');
  await assert.rejects(insert(shopA), {code:'42501'});
  await db.exec('set role service_role');
  await assert.rejects(insert(shopB), {code:'23503'});
});
