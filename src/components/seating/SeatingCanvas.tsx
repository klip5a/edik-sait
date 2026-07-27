import { useEffect, useRef, useState } from 'preact/hooks'

export interface SeatedGuest {
  id: number
  name: string
  tag?: { name: string; color: string } | null
  tableNumber: number | null
  seatNumber: number | null
}

interface SeatingCanvasProps {
  guests: readonly SeatedGuest[]
  admin?: boolean
  selectedSeat?: { table: number; seat: number } | null
}

interface SeatLayout {
  x: number
  y: number
  rotation: number
}

interface TableLayout {
  x: number
  y: number
  chairs: readonly SeatLayout[]
}

const WIDTH = 800
const HEIGHT = 650
const TABLE_RADIUS = 71
const CHAIR_WIDTH = 50
const CHAIR_HEIGHT = 34
const SEATING_FRAME_INSET = 24
const SEATING_FRAME_TOP = 110

// Manual seating layout. Change x/y to move a table or chair.
// rotation:
// 0 = horizontal
// 90 = vertical
// 45 = diagonal
// -45 = diagonal to the other side
const TABLE_LAYOUTS: readonly TableLayout[] = [
  {
    x: 220,
    y: 260,
    chairs: [
      { x: 190, y: 172, rotation: -20 }, // table 1, chair 1
      { x: 135, y: 210, rotation: 120 }, // table 1, chair 2
      { x: 126, y: 276, rotation: 80 }, // table 1, chair 3
      { x: 157, y: 338, rotation: 40 }, // table 1, chair 4
      { x: 220, y: 354, rotation: 0 }, // table 1, chair 5
      { x: 283, y: 338, rotation: -40 }, // table 1, chair 6
    ],
  },
  {
    x: 580,
    y: 260,
    chairs: [
      { x: 622, y: 177, rotation: 25 }, // table 2, chair 1
      { x: 669, y: 224, rotation: 70 }, // table 2, chair 2
      { x: 674, y: 286, rotation: 110 }, // table 2, chair 3
      { x: 643, y: 338, rotation: 140 }, // table 2, chair 4
      { x: 580, y: 359, rotation: 0 }, // table 2, chair 5
      { x: 517, y: 338, rotation: 40 }, // table 2, chair 6
    ],
  },
  {
    x: 220,
    y: 485,
    chairs: [
      { x: 152, y: 412, rotation: 135 }, // table 3, chair 1
      { x: 126, y: 470, rotation: 99 }, // table 3, chair 2
      { x: 131, y: 528, rotation: 60 }, // table 3, chair 3
      { x: 178, y: 569, rotation: 27 }, // table 3, chair 4
      { x: 241, y: 574, rotation: -15 }, // table 3, chair 5
      { x: 299, y: 547, rotation: -50 }, // table 3, chair 6
    ],
  },
  {
    x: 580,
    y: 485,
    chairs: [
      { x: 653, y: 422, rotation: 45 }, // table 4, chair 1
      { x: 679, y: 485, rotation: 90 }, // table 4, chair 2
      { x: 663, y: 544, rotation: 130 }, // table 4, chair 3
      { x: 605, y: 579, rotation: 165 }, // table 4, chair 4
      { x: 539, y: 574, rotation: 30 }, // table 4, chair 5
      { x: 491, y: 528, rotation: 70 }, // table 4, chair 6
    ],
  },
] as const

const TABLES = TABLE_LAYOUTS.map(({ x, y }) => ({ x, y }))

function chairPosition(tableIndex: number, seatIndex: number) {
  return TABLE_LAYOUTS[tableIndex].chairs[seatIndex]
}

function displaySeatNumber(tableNumber: number, seatNumber: number) {
  return (tableNumber - 1) * 6 + seatNumber
}

function toRadians(degrees: number) {
  return degrees * Math.PI / 180
}

function getSeatingFrameBounds() {
  return {
    x: SEATING_FRAME_INSET,
    y: SEATING_FRAME_TOP,
    width: WIDTH - SEATING_FRAME_INSET * 2,
    height: HEIGHT - SEATING_FRAME_TOP - SEATING_FRAME_INSET,
  }
}

function tableAtPoint(clientX: number, clientY: number, rect: DOMRect) {
  const x = (clientX - rect.left) * (WIDTH / rect.width)
  const y = (clientY - rect.top) * (HEIGHT / rect.height)

  for (let index = 0; index < TABLES.length; index += 1) {
    const table = TABLES[index]
    const distance = Math.hypot(x - table.x, y - table.y)
    if (distance <= TABLE_RADIUS) return index + 1
  }

  return null
}

export function SeatingCanvas({ guests, selectedSeat }: SeatingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const [hoveredTable, setHoveredTable] = useState<number | null>(null)
  const [activeTable, setActiveTable] = useState<number | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const host = hostRef.current
    if (!canvas || !host) return

    const draw = () => {
      const rect = host.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(rect.width * ratio))
      canvas.height = Math.max(1, Math.round(rect.width * HEIGHT / WIDTH * ratio))
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT)
      drawRoom(ctx, guests, hoveredTable ?? activeTable, selectedSeat)
    }

    const observer = new ResizeObserver(draw)
    observer.observe(host)
    draw()
    return () => observer.disconnect()
  }, [guests, hoveredTable, activeTable, selectedSeat])

  const shownTable = hoveredTable ?? activeTable
  const shownGuests = shownTable ? guests.filter((guest) => guest.tableNumber === shownTable) : []
  const canShowOverlay = Boolean(shownTable && shownGuests.length)

  const handlePointerMove = (event: MouseEvent | PointerEvent) => {
    if ((event.target as HTMLElement).closest('[data-seating-overlay]')) return
    const rect = hostRef.current?.getBoundingClientRect()
    if (!rect) return
    setHoveredTable(tableAtPoint(event.clientX, event.clientY, rect))
  }

  const handlePointerLeave = () => setHoveredTable(null)

  const handleTableClick = (event: MouseEvent) => {
    const rect = hostRef.current?.getBoundingClientRect()
    if (!rect) return
    const table = tableAtPoint(event.clientX, event.clientY, rect)
    if (!table) return
    setActiveTable(activeTable === table ? null : table)
  }

  return (
    <div
      ref={hostRef}
      class="relative mx-auto w-full max-w-[50rem] overflow-hidden rounded-3xl bg-[#f6f0e4] shadow-soft outline-1 -outline-offset-1 outline-black/10"
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      onClick={handleTableClick}
    >
      <canvas ref={canvasRef} class="block aspect-[800/650] w-full" aria-hidden="true" />

      {TABLES.map((table, tableIndex) => (
        <button
          type="button"
          class="sr-only"
          style={{ left: `${table.x / WIDTH * 100}%`, top: `${table.y / HEIGHT * 100}%` }}
          aria-label={`Стол ${tableIndex + 1}. ${guests.filter((guest) => guest.tableNumber === tableIndex + 1).map((guest) => guest.name).join(', ') || 'Гости не назначены'}`}
          onFocus={() => setHoveredTable(tableIndex + 1)}
          onBlur={() => setHoveredTable(null)}
          onClick={() => setActiveTable(activeTable === tableIndex + 1 ? null : tableIndex + 1)}
        >
          Стол {tableIndex + 1}
        </button>
      ))}

      {canShowOverlay ? (
        <div
          class="absolute top-3 right-3 left-3 z-10 max-h-[calc(100%-1.5rem)] touch-pan-y overflow-y-auto overscroll-contain rounded-2xl bg-white/95 p-3 text-left text-[1rem] shadow-[0_12px_35px_rgb(67_58_51/0.18)] backdrop-blur-sm [scrollbar-gutter:stable] sm:left-auto sm:w-[min(19rem,58%)] sm:p-4"
          data-seating-overlay
          role="region"
          aria-label={`Гости за столом ${shownTable}`}
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <div class="sticky top-0 flex items-center justify-between gap-3 bg-white/95 pb-1 backdrop-blur-sm">
            <strong class="block text-[1.5rem] leading-tight text-gold-deep">
              Стол {shownTable}
            </strong>
            <button
              type="button"
              class="grid size-11 shrink-0 place-items-center rounded-full bg-paper text-xl font-semibold text-ink-soft shadow-[0_1px_2px_rgb(67_58_51/0.08)] transition-transform active:scale-[0.96]"
              aria-label="Закрыть информацию о столе"
              onClick={() => {
                setHoveredTable(null)
                setActiveTable(null)
              }}
            >
              ×
            </button>
          </div>
          <ul class="mt-2 mb-0 list-none space-y-1 p-0">
            {shownGuests
              .slice()
              .sort((left, right) => (left.seatNumber ?? 99) - (right.seatNumber ?? 99))
              .map((guest, index) => (
                <li
                  class={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-2.5 py-2 ${
                    index % 2 === 0 ? 'bg-white' : 'bg-[#f4ecdf]'
                  }`}
                  key={guest.id}
                >
                  <span class="flex min-w-0 flex-col items-start gap-1">
                    <span class="max-w-full leading-[1.25] font-medium wrap-break-word text-pretty">
                      {guest.name}
                    </span>
                    {guest.tag ? (
                      <span
                        class="inline-flex max-w-full rounded-full px-2 py-1 text-[0.75rem] leading-none font-semibold text-white shadow-[0_1px_2px_rgb(0_0_0/0.12)]"
                        style={{ backgroundColor: guest.tag.color }}
                      >
                        <span class="truncate">{guest.tag.name}</span>
                      </span>
                    ) : null}
                  </span>
                  <span class="shrink-0 whitespace-nowrap tabular-nums text-ink-soft">
                    {guest.seatNumber == null
                      ? 'место не указано'
                      : `${displaySeatNumber(shownTable!, guest.seatNumber)} место`}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

function drawRoom(
  ctx: CanvasRenderingContext2D,
  guests: readonly SeatedGuest[],
  highlightedTable: number | null,
  selectedSeat?: { table: number; seat: number } | null,
) {
  const seatingFrame = getSeatingFrameBounds()

  ctx.clearRect(0, 0, WIDTH, HEIGHT)
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT)
  gradient.addColorStop(0, '#fbf8f1')
  gradient.addColorStop(1, '#eee4d3')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.strokeStyle = 'rgba(91,76,58,.13)'
  ctx.lineWidth = 1
  for (let x = 40; x < WIDTH; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHT); ctx.stroke() }
  for (let y = 35; y < HEIGHT; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WIDTH, y); ctx.stroke() }

  ctx.fillStyle = '#d8c5a5'
  roundedRect(ctx, 160, 22, 480, 72, 14); ctx.fill()
  ctx.fillStyle = '#5c4b3b'; ctx.font = '600 20px Georgia'; ctx.textAlign = 'center'; ctx.fillText('ПРЕЗИДИУМ', 400, 65)

  ctx.fillStyle = 'rgba(201,154,72,.10)'
  roundedRect(ctx, seatingFrame.x, seatingFrame.y, seatingFrame.width, seatingFrame.height, 30); ctx.fill()
  ctx.strokeStyle = 'rgba(156,108,38,.24)'; ctx.lineWidth = 2; ctx.stroke()

  TABLES.forEach((table, tableIndex) => {
    for (let seatIndex = 0; seatIndex < 6; seatIndex++) {
      const chair = chairPosition(tableIndex, seatIndex)
      const occupied = guests.some((guest) => guest.tableNumber === tableIndex + 1 && guest.seatNumber === seatIndex + 1)
      ctx.save(); ctx.translate(chair.x, chair.y); ctx.rotate(toRadians(chair.rotation))
      ctx.fillStyle = occupied ? '#c99a48' : '#f8f3e9'; ctx.strokeStyle = occupied ? '#9c6c26' : '#9b8c7b'; ctx.lineWidth = 2
      roundedRect(ctx, -CHAIR_WIDTH / 2, -CHAIR_HEIGHT / 2, CHAIR_WIDTH, CHAIR_HEIGHT, 7); ctx.fill(); ctx.stroke(); ctx.restore()
      ctx.fillStyle = occupied ? '#fffdf8' : '#5c4b3b'
      ctx.font = '600 14px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(displaySeatNumber(tableIndex + 1, seatIndex + 1)), chair.x, chair.y)
      if (selectedSeat?.table === tableIndex + 1 && selectedSeat.seat === seatIndex + 1) {
        ctx.beginPath(); ctx.arc(chair.x, chair.y, 25, 0, Math.PI * 2); ctx.strokeStyle = '#9c6c26'; ctx.lineWidth = 4; ctx.stroke()
      }
    }
    ctx.beginPath(); ctx.arc(table.x, table.y, TABLE_RADIUS, 0, Math.PI * 2)
    ctx.fillStyle = highlightedTable === tableIndex + 1 ? '#ead7ad' : '#fffdf8'; ctx.fill()
    ctx.strokeStyle = highlightedTable === tableIndex + 1 ? '#9c6c26' : '#b69b72'; ctx.lineWidth = highlightedTable === tableIndex + 1 ? 4 : 2; ctx.stroke()
    ctx.fillStyle = '#6b5844'; ctx.font = '500 24px Georgia'; ctx.textBaseline = 'alphabetic'; ctx.fillText(String(tableIndex + 1), table.x, table.y + 8)
  })

}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath(); ctx.roundRect(x, y, width, height, radius)
}
