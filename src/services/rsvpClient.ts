export interface RsvpPayload {
  guestId?: number
  name: string
  attendance: string
  ceremony: string
  photoSession: string
  guestCount?: string
  drinksAlcohol: string
  alcohol: string[]
  alcoholOther: string
  dietary?: string
  comment: string
  website: string
}

export async function submitRsvp(payload: RsvpPayload): Promise<{ mode: 'remote' | 'demo'; guestId?: number }> {
  const response = await fetch('/api/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  const result = await response.json().catch(() => ({}))
  if (!response.ok || !result.ok) throw new Error(result.message || 'Не удалось отправить ответ')
  return { mode: 'remote', guestId: typeof result.id === 'number' ? result.id : undefined }
}
