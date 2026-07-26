import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { secureHeaders } from 'hono/secure-headers'
import { z } from 'zod'
import { createSession, destroySession, hasSession, requireAdmin, verifyPassword } from './auth.js'
import { db, listGuests, listRsvpResponses, normalizeName, publicSeating, type GuestRow, type RsvpResponseRow } from './db.js'

const app = new Hono()
app.use('*', secureHeaders({
  referrerPolicy: 'strict-origin-when-cross-origin',
}))

const yesNo = z.enum(['yes', 'no', ''])
const guestSchema = z.object({
  guestId: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2).max(120),
  publicName: z.string().trim().min(1).max(80).optional(),
  attendance: yesNo.default(''),
  ceremony: yesNo.default(''),
  photoSession: yesNo.default(''),
  guestCount: z.coerce.number().int().min(1).max(4).default(1),
  drinksAlcohol: yesNo.default(''),
  alcohol: z.array(z.string().max(40)).max(12).default([]),
  alcoholOther: z.string().max(120).default(''),
  dietary: z.string().max(500).default(''),
  comment: z.string().max(1000).default(''),
})
const adminGuestUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  publicName: z.string().trim().min(1).max(80).optional(),
  ceremony: yesNo.optional(),
  photoSession: yesNo.optional(),
  drinksAlcohol: yesNo.optional(),
  alcohol: z.array(z.string().max(40)).max(12).optional(),
  alcoholOther: z.string().max(120).optional(),
  comment: z.string().max(1000).optional(),
})

app.get('/api/health', (c) => c.json({ ok: true }))
app.get('/api/seating', (c) => c.json({ ok: true, guests: publicSeating() }))

app.post('/api/rsvp', async (c) => {
  const raw = await c.req.json().catch(() => null)
  if (raw?.website) return c.json({ ok: true })
  const parsed = guestSchema.safeParse(raw)
  if (!parsed.success) return c.json({ ok: false, message: 'Проверьте заполнение формы.' }, 400)
  const g = parsed.data
  const payload = { ...g, publicName: g.publicName || g.name, normalizedName: normalizeName(g.name), alcohol: JSON.stringify(g.alcohol) }
  const byId = g.guestId ? db.prepare('SELECT id FROM guests WHERE id = ?').get(g.guestId) as Pick<GuestRow, 'id'> | undefined : undefined
  const existingByName = db.prepare('SELECT id FROM guests WHERE normalized_name = ?').get(payload.normalizedName) as Pick<GuestRow, 'id'> | undefined
  const guestId = byId?.id ?? existingByName?.id ?? Number(db.prepare(
    'INSERT INTO guests (name, public_name, normalized_name) VALUES (?, ?, ?)',
  ).run(g.name, payload.publicName, payload.normalizedName).lastInsertRowid)

  db.prepare(`
    INSERT INTO rsvp_responses (
      guest_id, name, attendance, ceremony, photo_session, guest_count,
      drinks_alcohol, alcohol_preferences, alcohol_other, dietary, comment
    )
    VALUES (
      @guestId, @name, @attendance, @ceremony, @photoSession, @guestCount,
      @drinksAlcohol, @alcohol, @alcoholOther, @dietary, @comment
    )
  `).run({ ...payload, guestId })
  return c.json({ ok: true, id: guestId })
})

app.post('/api/admin/login', async (c) => {
  const body = await c.req.json().catch(() => null)
  const username = String(body?.username || '')
  const password = String(body?.password || '')
  const expectedUsername = process.env.ADMIN_USERNAME || 'admin'
  if (username !== expectedUsername || !verifyPassword(password)) return c.json({ ok: false, message: 'Неверный логин или пароль.' }, 401)
  createSession(c)
  return c.json({ ok: true })
})
app.post('/api/admin/logout', (c) => { destroySession(c); return c.json({ ok: true }) })
app.get('/api/admin/session', (c) => c.json({ ok: true, authenticated: hasSession(c) }))

app.use('/api/admin/*', requireAdmin)
app.get('/api/admin/guests', (c) => c.json({ ok: true, guests: listGuests().map(serializeGuest) }))
app.get('/api/admin/responses', (c) => c.json({ ok: true, responses: listRsvpResponses().map(serializeResponse) }))
app.post('/api/admin/guests', async (c) => {
  const parsed = guestSchema.safeParse(await c.req.json().catch(() => null))
  if (!parsed.success) return c.json({ ok: false, message: 'Некорректные данные гостя.' }, 400)
  const g = parsed.data
  try {
    const result = db.prepare('INSERT INTO guests (name, public_name, normalized_name) VALUES (?, ?, ?)').run(g.name, g.publicName || g.name, normalizeName(g.name))
    return c.json({ ok: true, id: Number(result.lastInsertRowid) }, 201)
  } catch { return c.json({ ok: false, message: 'Гость с таким именем уже существует.' }, 409) }
})
app.patch('/api/admin/guests/:id', async (c) => {
  const current = db.prepare('SELECT * FROM guests WHERE id = ?').get(c.req.param('id')) as GuestRow | undefined
  if (!current) return c.json({ ok: false, message: 'Гость не найден.' }, 404)
  const parsed = adminGuestUpdateSchema.safeParse(await c.req.json().catch(() => ({})))
  if (!parsed.success) return c.json({ ok: false, message: 'Некорректные ответы гостя.' }, 400)
  const update = parsed.data
  const name = update.name ?? current.name
  const publicName = update.publicName ?? current.public_name
  db.prepare(`
    UPDATE guests
    SET name=?, public_name=?, normalized_name=?, ceremony=?, photo_session=?,
        drinks_alcohol=?, alcohol_preferences=?, alcohol_other=?, comment=?,
        updated_at=CURRENT_TIMESTAMP
    WHERE id=?
  `).run(
    name,
    publicName,
    normalizeName(name),
    update.ceremony ?? current.ceremony,
    update.photoSession ?? current.photo_session,
    update.drinksAlcohol ?? current.drinks_alcohol,
    JSON.stringify(update.alcohol ?? JSON.parse(current.alcohol_preferences)),
    update.alcoholOther ?? current.alcohol_other,
    update.comment ?? current.comment,
    current.id,
  )
  return c.json({ ok: true })
})
app.delete('/api/admin/guests/:id', (c) => {
  db.prepare('DELETE FROM guests WHERE id = ?').run(c.req.param('id'))
  return c.json({ ok: true })
})
app.patch('/api/admin/responses/:id', async (c) => {
  const current = db.prepare('SELECT * FROM rsvp_responses WHERE id = ?').get(c.req.param('id')) as RsvpResponseRow | undefined
  if (!current) return c.json({ ok: false, message: 'Запись не найдена.' }, 404)
  const parsed = adminGuestUpdateSchema.safeParse(await c.req.json().catch(() => ({})))
  if (!parsed.success) return c.json({ ok: false, message: 'Некорректные ответы гостя.' }, 400)
  const update = parsed.data
  db.prepare(`
    UPDATE rsvp_responses
    SET ceremony=?, photo_session=?, drinks_alcohol=?, alcohol_preferences=?,
        alcohol_other=?, comment=?, updated_at=CURRENT_TIMESTAMP
    WHERE id=?
  `).run(
    update.ceremony ?? current.ceremony,
    update.photoSession ?? current.photo_session,
    update.drinksAlcohol ?? current.drinks_alcohol,
    JSON.stringify(update.alcohol ?? JSON.parse(current.alcohol_preferences)),
    update.alcoholOther ?? current.alcohol_other,
    update.comment ?? current.comment,
    current.id,
  )
  return c.json({ ok: true })
})
app.delete('/api/admin/responses/:id', (c) => {
  db.prepare('DELETE FROM rsvp_responses WHERE id = ?').run(c.req.param('id'))
  return c.json({ ok: true })
})
app.put('/api/admin/seats/:table/:seat', async (c) => {
  const table = Number(c.req.param('table')); const seat = Number(c.req.param('seat'))
  const body = await c.req.json().catch(() => null); const guestId = Number(body?.guestId)
  if (table < 1 || table > 4 || seat < 1 || seat > 6 || !guestId) return c.json({ ok: false, message: 'Некорректное место.' }, 400)
  try {
    db.transaction(() => {
      db.prepare('UPDATE guests SET table_number=NULL, seat_number=NULL WHERE table_number=? AND seat_number=?').run(table, seat)
      db.prepare('UPDATE guests SET table_number=?, seat_number=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(table, seat, guestId)
    })()
    return c.json({ ok: true })
  } catch { return c.json({ ok: false, message: 'Место уже занято.' }, 409) }
})
app.delete('/api/admin/seats/:table/:seat', (c) => {
  db.prepare('UPDATE guests SET table_number=NULL, seat_number=NULL, updated_at=CURRENT_TIMESTAMP WHERE table_number=? AND seat_number=?').run(c.req.param('table'), c.req.param('seat'))
  return c.json({ ok: true })
})
app.get('/api/admin/export', (c) => c.json({ exportedAt: new Date().toISOString(), guests: listGuests().map(serializeGuest) }))

function serializeGuest(row: GuestRow) {
  return { id: row.id, name: row.name, publicName: row.public_name, attendance: row.attendance, ceremony: row.ceremony, photoSession: row.photo_session, guestCount: row.guest_count, drinksAlcohol: row.drinks_alcohol, alcohol: JSON.parse(row.alcohol_preferences), alcoholOther: row.alcohol_other, dietary: row.dietary, comment: row.comment, tableNumber: row.table_number, seatNumber: row.seat_number }
}

function serializeResponse(row: RsvpResponseRow) {
  return {
    id: row.id,
    guestId: row.guest_id,
    name: row.name,
    attendance: row.attendance,
    ceremony: row.ceremony,
    photoSession: row.photo_session,
    guestCount: row.guest_count,
    drinksAlcohol: row.drinks_alcohol,
    alcohol: JSON.parse(row.alcohol_preferences),
    alcoholOther: row.alcohol_other,
    dietary: row.dietary,
    comment: row.comment,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

app.use('/*', serveStatic({ root: './dist' }))
app.get('*', serveStatic({ path: './dist/index.html' }))

const port = Number(process.env.PORT || 3000)
serve({ fetch: app.fetch, port }, ({ port: actualPort }) => console.log(`Wedding server: http://localhost:${actualPort}`))
