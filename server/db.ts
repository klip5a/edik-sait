import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export interface GuestRow {
  id: number
  name: string
  public_name: string
  normalized_name: string
  attendance: string
  ceremony: string
  photo_session: string
  guest_count: number
  drinks_alcohol: string
  alcohol_preferences: string
  alcohol_other: string
  dietary: string
  comment: string
  tag_id: number | null
  table_number: number | null
  seat_number: number | null
  created_at: string
  updated_at: string
}

export interface AdminGuestRow extends GuestRow {
  tag_name: string | null
  tag_color: string | null
}

export interface GuestTagRow {
  id: number
  name: string
  color: string
  created_at: string
  updated_at: string
}

export interface RsvpResponseRow {
  id: number
  guest_id: number | null
  legacy_guest_id: number | null
  name: string
  attendance: string
  ceremony: string
  photo_session: string
  guest_count: number
  drinks_alcohol: string
  alcohol_preferences: string
  alcohol_other: string
  dietary: string
  comment: string
  created_at: string
  updated_at: string
}

export interface ScheduleItem {
  id: string
  time: string
  title: string
  detail?: string
  locationId?: 'ceremony' | 'banquet'
}

const defaultSchedule: readonly ScheduleItem[] = [
  { id: 'ceremony', time: '11:00', title: 'Торжественная регистрация', detail: 'Отделение ЗАГС Ленинского района', locationId: 'ceremony' },
  { id: 'reception', time: '14:30', title: 'Праздничный фуршет' },
  { id: 'banquet', time: '15:00', title: 'Банкетный зал', locationId: 'banquet' },
  { id: 'cake', time: '20:30', title: 'Свадебный торт' },
  { id: 'finale', time: '23:00', title: 'Завершение вечера' },
]

const databasePath = process.env.DATABASE_PATH || './data/wedding.sqlite'
mkdirSync(dirname(databasePath), { recursive: true })

export const db = new Database(databasePath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS guest_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    color TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS guests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    public_name TEXT NOT NULL,
    normalized_name TEXT NOT NULL UNIQUE,
    attendance TEXT NOT NULL DEFAULT '',
    ceremony TEXT NOT NULL DEFAULT '',
    photo_session TEXT NOT NULL DEFAULT '',
    guest_count INTEGER NOT NULL DEFAULT 1,
    drinks_alcohol TEXT NOT NULL DEFAULT '',
    alcohol_preferences TEXT NOT NULL DEFAULT '[]',
    alcohol_other TEXT NOT NULL DEFAULT '',
    dietary TEXT NOT NULL DEFAULT '',
    comment TEXT NOT NULL DEFAULT '',
    tag_id INTEGER REFERENCES guest_tags(id) ON DELETE SET NULL,
    table_number INTEGER CHECK (table_number BETWEEN 1 AND 4),
    seat_number INTEGER CHECK (seat_number BETWEEN 1 AND 6),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((table_number IS NULL AND seat_number IS NULL) OR (table_number IS NOT NULL AND seat_number IS NOT NULL))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS guests_unique_seat
    ON guests(table_number, seat_number)
    WHERE table_number IS NOT NULL AND seat_number IS NOT NULL;
  CREATE TABLE IF NOT EXISTS rsvp_responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guest_id INTEGER REFERENCES guests(id) ON DELETE SET NULL,
    legacy_guest_id INTEGER UNIQUE REFERENCES guests(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    attendance TEXT NOT NULL DEFAULT '',
    ceremony TEXT NOT NULL DEFAULT '',
    photo_session TEXT NOT NULL DEFAULT '',
    guest_count INTEGER NOT NULL DEFAULT 1,
    drinks_alcohol TEXT NOT NULL DEFAULT '',
    alcohol_preferences TEXT NOT NULL DEFAULT '[]',
    alcohol_other TEXT NOT NULL DEFAULT '',
    dietary TEXT NOT NULL DEFAULT '',
    comment TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS admin_sessions (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`)

const guestColumns = db.prepare('PRAGMA table_info(guests)').all() as Array<{ name: string }>
if (!guestColumns.some((column) => column.name === 'tag_id')) {
  db.exec('ALTER TABLE guests ADD COLUMN tag_id INTEGER REFERENCES guest_tags(id) ON DELETE SET NULL')
}

db.prepare('INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)').run(
  'schedule',
  JSON.stringify(defaultSchedule),
)

db.exec(`
  INSERT OR IGNORE INTO rsvp_responses (
    guest_id, legacy_guest_id, name, attendance, ceremony, photo_session,
    guest_count, drinks_alcohol, alcohol_preferences, alcohol_other, dietary,
    comment, created_at, updated_at
  )
  SELECT
    id, id, name, attendance, ceremony, photo_session, guest_count,
    drinks_alcohol, alcohol_preferences, alcohol_other, dietary, comment,
    created_at, updated_at
  FROM guests
  WHERE ceremony <> ''
     OR photo_session <> ''
     OR drinks_alcohol <> ''
     OR alcohol_preferences <> '[]'
     OR alcohol_other <> ''
     OR dietary <> ''
     OR comment <> '';
`)

export function normalizeName(value: string) {
  return value.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim()
}

export function listGuests() {
  return db.prepare(`
    SELECT guests.*, guest_tags.name AS tag_name, guest_tags.color AS tag_color
    FROM guests
    LEFT JOIN guest_tags ON guest_tags.id = guests.tag_id
    ORDER BY guests.name COLLATE NOCASE
  `).all() as AdminGuestRow[]
}

export function listRsvpResponses() {
  return db.prepare('SELECT * FROM rsvp_responses ORDER BY created_at DESC, id DESC').all() as RsvpResponseRow[]
}

export function publicSeating() {
  const rows = db.prepare(`
    SELECT
      guests.id,
      guests.public_name AS name,
      guests.table_number AS tableNumber,
      guests.seat_number AS seatNumber,
      guest_tags.name AS tagName,
      guest_tags.color AS tagColor
    FROM guests
    LEFT JOIN guest_tags ON guest_tags.id = guests.tag_id
    WHERE table_number IS NOT NULL AND seat_number IS NOT NULL
    ORDER BY table_number, seat_number
  `).all() as Array<{
    id: number
    name: string
    tableNumber: number
    seatNumber: number
    tagName: string | null
    tagColor: string | null
  }>

  return rows.map(({ tagName, tagColor, ...guest }) => ({
    ...guest,
    tag: tagName && tagColor ? { name: tagName, color: tagColor } : null,
  }))
}

export function listGuestTags() {
  return db.prepare('SELECT * FROM guest_tags ORDER BY name COLLATE NOCASE').all() as GuestTagRow[]
}

export function getSchedule() {
  const row = db.prepare('SELECT value FROM site_settings WHERE key = ?').get('schedule') as
    | { value: string }
    | undefined

  if (!row) return [...defaultSchedule]

  try {
    return JSON.parse(row.value) as ScheduleItem[]
  } catch {
    return [...defaultSchedule]
  }
}

export function saveSchedule(schedule: readonly ScheduleItem[]) {
  db.prepare(`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES ('schedule', ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP
  `).run(JSON.stringify(schedule))
}

export function listGuestTags() {
  return db.prepare('SELECT * FROM guest_tags ORDER BY name COLLATE NOCASE').all() as GuestTagRow[]
}

export function getSchedule() {
  const row = db.prepare('SELECT value FROM site_settings WHERE key = ?').get('schedule') as
    | { value: string }
    | undefined

  if (!row) return [...defaultSchedule]

  try {
    return JSON.parse(row.value) as ScheduleItem[]
  } catch {
    return [...defaultSchedule]
  }
}

export function saveSchedule(schedule: readonly ScheduleItem[]) {
  db.prepare(`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES ('schedule', ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP
  `).run(JSON.stringify(schedule))
}
