import type { RsvpPayload } from './rsvpClient'
import type { ScheduleEvent } from '../types/wedding'

export interface AdminGuest {
  id: number
  name: string
  publicName: string
  attendance: string
  ceremony: string
  photoSession: string
  guestCount: number
  drinksAlcohol: string
  alcohol: string[]
  alcoholOther: string
  dietary: string
  comment: string
  tagId: number | null
  tag: GuestTag | null
  tableNumber: number | null
  seatNumber: number | null
}

export interface GuestTag {
  id: number
  name: string
  color: string
}

export interface GuestAnswersUpdate {
  ceremony: string
  photoSession: string
  drinksAlcohol: string
  alcohol: string[]
  alcoholOther: string
  comment: string
}

export interface RsvpResponse extends GuestAnswersUpdate {
  id: number
  guestId: number | null
  name: string
  attendance: string
  guestCount: number
  dietary: string
  createdAt: string
  updatedAt: string
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin', ...options, headers: { 'Content-Type': 'application/json', ...options?.headers } })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.message || 'Ошибка сервера.')
  return result as T
}

export const weddingApi = {
  seating: () => request<{
    ok: true
    guests: Array<{
      id: number
      name: string
      tag: { name: string; color: string } | null
      tableNumber: number
      seatNumber: number
    }>
  }>('/api/seating'),
  schedule: () => request<{ ok: true; schedule: ScheduleEvent[] }>('/api/schedule'),
  rsvp: (payload: RsvpPayload) => request<{ ok: true }>('/api/rsvp', { method: 'POST', body: JSON.stringify(payload) }),
  session: () => request<{ authenticated: boolean }>('/api/admin/session'),
  login: (username: string, password: string) => request('/api/admin/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  logout: () => request('/api/admin/logout', { method: 'POST' }),
  guests: () => request<{ guests: AdminGuest[] }>('/api/admin/guests'),
  responses: () => request<{ responses: RsvpResponse[] }>('/api/admin/responses'),
  tags: () => request<{ tags: GuestTag[] }>('/api/admin/tags'),
  adminSchedule: () => request<{ schedule: ScheduleEvent[] }>('/api/admin/schedule'),
  saveSchedule: (schedule: readonly ScheduleEvent[]) =>
    request<{ ok: true; schedule: ScheduleEvent[] }>('/api/admin/schedule', {
      method: 'PUT',
      body: JSON.stringify({ schedule }),
    }),
  addGuest: (name: string, tagId: number | null) =>
    request<{ ok: true; id: number }>('/api/admin/guests', {
      method: 'POST',
      body: JSON.stringify({ name, tagId }),
    }),
  updateGuest: (id: number, update: { name: string; tagId: number | null }) =>
    request(`/api/admin/guests/${id}`, { method: 'PATCH', body: JSON.stringify(update) }),
  addTag: (name: string, color: string) =>
    request<{ ok: true; tag: GuestTag }>('/api/admin/tags', {
      method: 'POST',
      body: JSON.stringify({ name, color }),
    }),
  updateTag: (id: number, update: { name: string; color: string }) =>
    request(`/api/admin/tags/${id}`, { method: 'PATCH', body: JSON.stringify(update) }),
  deleteTag: (id: number) => request(`/api/admin/tags/${id}`, { method: 'DELETE' }),
  updateResponse: (id: number, answers: GuestAnswersUpdate) => request(`/api/admin/responses/${id}`, { method: 'PATCH', body: JSON.stringify(answers) }),
  deleteResponse: (id: number) => request(`/api/admin/responses/${id}`, { method: 'DELETE' }),
  deleteGuest: (id: number) => request(`/api/admin/guests/${id}`, { method: 'DELETE' }),
  assignSeat: (table: number, seat: number, guestId: number) => request(`/api/admin/seats/${table}/${seat}`, { method: 'PUT', body: JSON.stringify({ guestId }) }),
  clearSeat: (table: number, seat: number) => request(`/api/admin/seats/${table}/${seat}`, { method: 'DELETE' }),
}
