import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  createListDataSource, Image, Keyboard, List, TapGestureRecognizer, Text, TextInput, View,
  useKeyboardInset, useSafeAreaInsets,
  type ListItem, type ListRenderers, type TextInputRef, type ViewRef,
} from 'nitro-ui-renderer'
import { TextMeasure } from 'app-textmeasure'
import { DATA_JSON } from './generated/rows'
import { PHOTOS, PHOTO_RATIOS } from './generated/photos'
import back from './assets/icons/back.svg'
import camera from './assets/icons/camera.svg'
import mic from './assets/icons/mic.svg'
import phone from './assets/icons/phone.svg'
import play from './assets/icons/play.svg'
import plus from './assets/icons/plus.svg'
import send from './assets/icons/send.svg'
import sticker from './assets/icons/sticker.svg'
import tailIn from './assets/icons/tail_in.svg'
import tailOut from './assets/icons/tail_out.svg'
import ticks from './assets/icons/ticks.svg'
import video from './assets/icons/video.svg'
import wallpaper from './assets/wallpaper.svg'
import wave0 from './assets/wave/wave_0.svg'
import wave1 from './assets/wave/wave_1.svg'
import wave2 from './assets/wave/wave_2.svg'
import wave3 from './assets/wave/wave_3.svg'
import wave4 from './assets/wave/wave_4.svg'
import wave5 from './assets/wave/wave_5.svg'

// WhatsApp iOS (light) palette
const BLUE = 0x007affff
const OUT_BG = 0xd9fdd3ff
const IN_BG = 0xffffffff
const META = 0x00000073
const READ = 0x53bdebff
const BAR_BG = 0xf6f6f6ff
const HAIRLINE = 0x0000002e
const WAVES = [wave0, wave1, wave2, wave3, wave4, wave5]
const PHOTO_W = 250
const FONT = 17
// Exact row heights (no self-sizing while scrolling). Text heights are baked at build time for one screen
// width (scripts/bake-heights.sh) and measured natively, exactly like <Text>, on any other width.
const measurer = new TextMeasure()
const BUBBLE_MAX = Math.floor(0.8 * (measurer.screenWidth - 28)) // row padding 14 + 14
const TEXT_W = BUBBLE_MAX - 18 // bubble padding 9 + 9
const CAPTION_W = PHOTO_W - 12 // photo bubble inner width minus caption padding 6 + 6

type Msg = { id: number; me: boolean; time: string; text?: string; photo?: number; duration?: number; first: boolean }
type Rows = { day: number; text: Msg; photo: Msg; voice: Msg }
// A prepared row (scripts/prepare-data.ts): [3, dayNumber] or [kind, id, me, "HH:MM", payload, first, caption?]
type Row = (string | number)[]

// ---------- formatting (cheap, no Intl) ----------
const pad = (n: number) => (n < 10 ? '0' + n : '' + n)
// Times are wall-clock seconds: the data's timestamps are local times written with a Z (nobody writes
// between midnight and 7am), so they are read with UTC getters, like the exact and React Native apps.
// Live messages are converted into the same space with wallNow().
const wallNow = () => (Date.now() - new Date().getTimezoneOffset() * 60000) / 1000
const clock = (t: number) => { const d = new Date(t * 1000); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) }
const dayNumber = (t: number) => Math.floor(t / 86400)
const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
/** The only date-dependent text: made when the day row is drawn. */
function dayLabel(day: number): string {
  const d = new Date(day * 86400000)
  const now = wallNow()
  const today = dayNumber(now)
  if (day === today) return "Aujourd'hui"
  if (day === today - 1) return 'Hier'
  const label = `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
  const year = new Date(now * 1000).getUTCFullYear()
  return d.getUTCFullYear() === year ? label : `${label} ${d.getUTCFullYear()}`
}
const duration = (s: number) => `${Math.floor(s / 60)}:${pad(s % 60)}`
// Reserve room on the last line for the time (+ ticks): non-breaking figure spaces, closed by a
// blank braille glyph so the run is not trimmed as trailing whitespace. Same trick WhatsApp uses.
const SPACER_IN = '\u2007\u2007\u2007\u2007\u2800'
const SPACER_OUT = '\u2007\u2007\u2007\u2007\u2007\u2007\u2800'
const withSpacer = (msg: Msg) => msg.text + (msg.me ? SPACER_OUT : SPACER_IN)

// ---------- data ----------
const DATA = JSON.parse(DATA_JSON) as { rows: Row[]; incoming: number[]; baked: { width: number; heights: number[] }; samples: number[] }
/** The whole transcript, then the live rows (append-only). */
const ROWS = DATA.rows

const msgOf = (r: Row): Msg => {
  const m: Msg = { id: r[1] as number, me: r[2] === 1, time: r[3] as string, first: r[5] === 1 }
  if (r[0] === 0) m.text = r[4] as string
  else if (r[0] === 1) { m.photo = r[4] as number; if (r[6] !== undefined) m.text = r[6] as string }
  else m.duration = r[4] as number
  return m
}
const hasText = (r: Row) => r[0] === 0 || (r[0] === 1 && r[6] !== undefined)
const textOf = (r: Row) => ((r[0] === 0 ? r[4] : r[6]) as string) + (r[2] === 1 ? SPACER_OUT : SPACER_IN)
const photoHeight = (n: number) => Math.round(PHOTO_W * PHOTO_RATIOS[n]!)

/** Measures the texts of rows [lo, hi) that have no height in `hs` yet: two native calls at most. */
function measureInto(hs: number[], lo: number, hi: number) {
  const texts: number[] = [], captions: number[] = []
  for (let k = lo; k < hi; k++) if (Number.isNaN(hs[k])) (ROWS[k]![0] === 0 ? texts : captions).push(k)
  if (texts.length > 0) measurer.heights(texts.map((k) => textOf(ROWS[k]!)), FONT, TEXT_W).forEach((h, i) => { hs[texts[i]!] = h })
  if (captions.length > 0) measurer.heights(captions.map((k) => textOf(ROWS[k]!)), FONT, CAPTION_W).forEach((h, i) => { hs[captions[i]!] = h })
}
const unmeasured = () => ROWS.map((r) => (hasText(r) ? NaN : 0))

// Regenerate the baked heights: launch with -BakeTextHeights, then scripts/bake-heights.sh copies the file.
if (measurer.hasLaunchArgument('-BakeTextHeights')) {
  const hs = unmeasured()
  measureInto(hs, 0, ROWS.length)
  measurer.writeDocument('text-heights.json', JSON.stringify({ width: measurer.screenWidth, rows: ROWS.length, heights: hs }))
}

/** Baked heights are used only on their width, and only if a live measurement of a few samples agrees exactly. */
function bakedFits(): boolean {
  const { baked, samples } = DATA
  if (baked.width !== measurer.screenWidth || samples.length === 0) return false
  return samples.every((k) => {
    const r = ROWS[k]!
    return measurer.heights([textOf(r)], FONT, r[0] === 0 ? TEXT_W : CAPTION_W)[0] === baked.heights[k]
  })
}
/** Text height per row; NaN until measured (only when the baked heights do not fit this screen). */
const textH: number[] = bakedFits() ? DATA.baked.heights : unmeasured()

function itemAt(k: number): ListItem<Rows> {
  const r = ROWS[k]!
  if (r[0] === 3) return { type: 'day', key: 'd' + r[1], data: r[1] as number, height: 40 }
  const msg = msgOf(r)
  const top = msg.first ? 6 : 2
  const key = '' + msg.id
  if (msg.photo !== undefined) {
    const caption = msg.text === undefined ? 0 : 5 + 4 + textH[k]!
    return { type: 'photo', key, data: msg, height: top + 6 + photoHeight(msg.photo) + caption }
  }
  if (msg.duration !== undefined) return { type: 'voice', key, data: msg, height: top + 54 }
  return { type: 'text', key, data: msg, height: top + 6 + 7 + textH[k]! }
}

// Rows never change once created, so a retained row is equal by identity: no rebinding on a page load.
const source = createListDataSource<Rows>({
  isContentEqualByType: {
    day: (a, b) => a.data === b.data,
    text: (a, b) => a.data.id === b.data.id,
    photo: (a, b) => a.data.id === b.data.id,
    voice: (a, b) => a.data.id === b.data.id,
  },
})

// ---------- window ----------
// The list holds a bounded window [lo, hi) of ROWS, so an arrival or a page costs O(window), never
// O(history): with all 10,222 rows in the list, every arrival re-diffed and re-laid-out the whole
// transcript (~50 ms of main thread per second, see DIARY.md). List has no onStartReached, so a page
// loads when a row near an edge of the window is bound; the renderer patch keeps the reading position
// when rows come or go above the viewport.
const INITIAL = 200, PAGE = 300, MAX = 900, EDGE = 150
const win = { lo: Math.max(0, ROWS.length - INITIAL), hi: ROWS.length }
const atLiveEnd = () => win.hi === ROWS.length
function showWindow() {
  measureInto(textH, win.lo, win.hi)
  const items: ListItem<Rows>[] = []
  for (let k = win.lo; k < win.hi; k++) items.push(itemAt(k))
  source.replaceData(items)
}
function pageUp() {
  if (win.lo === 0) return
  win.lo = Math.max(0, win.lo - PAGE)
  win.hi = Math.min(win.hi, win.lo + MAX) // drop rows far below the viewport
  showWindow()
}
function pageDown() {
  if (atLiveEnd()) return
  win.hi = Math.min(ROWS.length, win.hi + PAGE)
  win.lo = Math.max(win.lo, win.hi - MAX) // drop rows far above the viewport
  showWindow()
}
let nextPage: (() => void) | undefined
// The first layout binds the top rows before the anchor scrolls the list to the bottom: no paging until
// the first frame is on screen, so launch never loads a page nobody asked for.
let pagingReady = false
/** Called when a cell is bound to the row at `index` of the window: loads a page near an edge. */
function bound(index: number) {
  if (!pagingReady) return
  if (nextPage !== undefined) return
  if (index < EDGE && win.lo > 0) nextPage = pageUp
  else if (index >= win.hi - win.lo - EDGE && !atLiveEnd()) nextPage = pageDown
  else return
  // Never change the data source while the list is binding a cell.
  setTimeout(() => { const page = nextPage!; nextPage = undefined; page() }, 0)
}
showWindow()

// ---------- live messages ----------
let lastMsgRow = ROWS.length - 1 // the last row is always a message
let lastDay = (() => { let k = lastMsgRow; while (ROWS[k]![0] !== 3) k--; return ROWS[k]![1] as number })()
let nextId = (ROWS[lastMsgRow]![1] as number) + 1
/** Appends a live message (and its day row if the day changed); returns the index of its first new row. */
function pushLive(me: boolean, kind: 0 | 1 | 2, payload: string | number): number {
  const t = wallNow(), day = dayNumber(t), start = ROWS.length
  const newDay = day !== lastDay
  if (newDay) { ROWS.push([3, day]); textH.push(0) }
  const first = newDay || (ROWS[lastMsgRow]![2] === 1) !== me ? 1 : 0
  ROWS.push([kind, nextId++, me ? 1 : 0, clock(t), payload, first])
  textH.push(kind === 0 ? NaN : 0)
  measureInto(textH, ROWS.length - 1, ROWS.length)
  lastDay = day
  lastMsgRow = ROWS.length - 1
  return start
}

// ---------- "am I at the bottom?" without scroll events ----------
// ponytail: List exposes no scroll offset, so we read the last row's on-screen frame instead.
// Upgrade path: an onScroll/contentOffset API on List, if NitroUI adds one.
const rowViews = new Map<string, ViewRef>()
let listBox: ViewRef | null = null
function isAtBottom(): boolean {
  const row = rowViews.get('' + ROWS[lastMsgRow]![1])
  if (!row || !listBox) return false
  const r = row.getFrameInWindow()
  const l = listBox.getFrameInWindow()
  const bottom = r.y + r.height
  return bottom > l.y && bottom <= l.y + l.height + 80
}
function useTrackedRow(key: string) {
  const ref = useRef<ViewRef>(null)
  useLayoutEffect(() => {
    const view = ref.current
    if (view === null) return
    rowViews.set(key, view)
    return () => { if (rowViews.get(key) === view) rowViews.delete(key) }
  }, [key])
  return ref
}

// ---------- rows ----------
function Meta({ msg, light }: { msg: Msg; light?: boolean }) {
  return (
    <View layout={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text fontSize={11} color={light ? 0xffffffff : META}>{msg.time}</Text>
      {msg.me ? <Image image={ticks} resizeMode="contain" layout={{ width: 17, height: 11, marginLeft: 3 }} style={{ tintColor: light ? 0xffffffff : READ }} /> : null}
    </View>
  )
}

function Bubble({ msg, width, children }: { msg: Msg; width?: number; children: ReactNode }) {
  const ref = useTrackedRow('' + msg.id)
  const bg = msg.me ? OUT_BG : IN_BG
  return (
    <View ref={ref} layout={{ paddingTop: msg.first ? 6 : 2, paddingHorizontal: 14, alignItems: msg.me ? 'flex-end' : 'flex-start' }}>
      <View layout={{ maxWidth: BUBBLE_MAX, width }}>
        <View
          layout={{ width }}
          style={{
            background: bg, cornerRadius: 8,
            maskedCorners: msg.first ? (msg.me ? ['topLeft', 'bottomLeft', 'bottomRight'] : ['topRight', 'bottomLeft', 'bottomRight']) : undefined,
            boxShadow: [{ offsetX: 0, offsetY: 0.5, blurRadius: 0.5, color: 0x00000026 }],
          }}
        >
          {children}
        </View>
        {msg.first ? (
          <Image
            image={msg.me ? tailOut : tailIn}
            layout={{ position: 'absolute', top: 0, width: 8, height: 13, ...(msg.me ? { right: -8 } : { left: -8 }) }}
            style={{ tintColor: bg }}
          />
        ) : null}
      </View>
    </View>
  )
}

function TextRow({ msg }: { msg: Msg }) {
  return (
    <Bubble msg={msg}>
      <View layout={{ paddingTop: 6, paddingBottom: 7, paddingHorizontal: 9 }}>
        <Text fontSize={FONT}>{withSpacer(msg)}</Text>
        <View layout={{ position: 'absolute', right: 8, bottom: 5 }}><Meta msg={msg} /></View>
      </View>
    </Bubble>
  )
}

function PhotoRow({ msg }: { msg: Msg }) {
  const n = msg.photo!
  return (
    <Bubble msg={msg} width={PHOTO_W + 6}>
      <View layout={{ padding: 3 }}>
        <Image
          image={PHOTOS[n]!}
          recyclingKey={'' + n}
          layout={{ width: PHOTO_W, height: photoHeight(n), overflow: 'hidden' }}
          style={{ cornerRadius: 6 }}
        />
        {msg.text === undefined ? (
          <View
            layout={{ position: 'absolute', right: 9, bottom: 9, paddingHorizontal: 6, paddingVertical: 2 }}
            style={{ background: 0x00000040, cornerRadius: 9 }}
          >
            <Meta msg={msg} light />
          </View>
        ) : (
          <View layout={{ paddingTop: 5, paddingBottom: 4, paddingHorizontal: 6 }}>
            <Text fontSize={FONT}>{withSpacer(msg)}</Text>
            <View layout={{ position: 'absolute', right: 5, bottom: 2 }}><Meta msg={msg} /></View>
          </View>
        )}
      </View>
    </Bubble>
  )
}

function VoiceRow({ msg }: { msg: Msg }) {
  const tint = msg.me ? 0x00000066 : 0x0000004d
  return (
    <Bubble msg={msg} width={262}>
      <View layout={{ height: 54, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 10 }}>
        <Image image={play} resizeMode="contain" layout={{ width: 20, height: 22 }} style={{ tintColor: 0x8696a0ff }} />
        <View layout={{ flex: 1, marginLeft: 12, height: 54, paddingTop: 7 }}>
          <View layout={{ flexDirection: 'row', alignItems: 'center' }}>
            <View layout={{ width: 11, height: 11, marginRight: 3 }} style={{ background: msg.me ? 0x53bdebff : 0x34b7f1ff, cornerRadius: 5.5 }} />
            <Image image={WAVES[msg.id % WAVES.length]!} resizeMode="stretch" layout={{ flex: 1, height: 26 }} style={{ tintColor: tint }} />
          </View>
          <View layout={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
            <Text fontSize={11} color={META}>{duration(msg.duration!)}</Text>
            <Meta msg={msg} />
          </View>
        </View>
      </View>
    </Bubble>
  )
}

const renderers: ListRenderers<Rows> = {
  day: ({ item, index }) => {
    bound(index)
    return (
      <View layout={{ height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <View layout={{ paddingHorizontal: 10, paddingVertical: 4 }} style={{ background: 0xffffffe6, cornerRadius: 8, boxShadow: [{ offsetX: 0, offsetY: 0.5, blurRadius: 0.5, color: 0x0000001f }] }}>
          <Text fontSize={12.5} fontWeight="medium" color={0x54656fff}>{dayLabel(item.data)}</Text>
        </View>
      </View>
    )
  },
  text: ({ item, index }) => { bound(index); return <TextRow msg={item.data} /> },
  photo: ({ item, index }) => { bound(index); return <PhotoRow msg={item.data} /> },
  voice: ({ item, index }) => { bound(index); return <VoiceRow msg={item.data} /> },
}

// ---------- screen ----------
type Anchor = { type: keyof Rows; key: string; alignment: number }
const TYPES = ['text', 'photo', 'voice'] as const
const anchorFor = (k: number, flip = false): Anchor => ({
  type: TYPES[ROWS[k]![0] as 0 | 1 | 2],
  key: '' + ROWS[k]![1],
  // ponytail: List only re-anchors when the anchor prop changes; nudging alignment forces it for the same row.
  alignment: flip ? 0.999999 : 1,
})

function Icon({ image, w, h, tint = BLUE, onTap }: { image: typeof back; w: number; h: number; tint?: number; onTap?: () => void }) {
  const gestures = useMemo(() => {
    if (!onTap) return undefined
    const tap = new TapGestureRecognizer()
    tap.onTap = onTap
    return [tap]
  }, [onTap])
  return <Image image={image} resizeMode="contain" layout={{ width: w, height: h }} style={{ tintColor: tint }} gestureRecognizers={gestures} />
}

function Header() {
  const insets = useSafeAreaInsets()
  return (
    <View style={{ background: BAR_BG }} layout={{ paddingTop: insets.top }}>
      <View layout={{ height: 52, flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: 16 }}>
        <Icon image={back} w={13} h={22} />
        <Text fontSize={17} color={BLUE} layout={{ marginLeft: 5, marginRight: 8 }}>12</Text>
        <Image image={PHOTOS[7]!} layout={{ width: 36, height: 36, overflow: 'hidden' }} style={{ cornerRadius: 18 }} />
        <View layout={{ flex: 1, marginLeft: 9 }}>
          <Text fontSize={16.5} fontWeight="semibold" numberOfLines={1}>Léa Martin</Text>
          <Text fontSize={12.5} color={0x8a8a8eff} numberOfLines={1}>en ligne</Text>
        </View>
        <Icon image={video} w={28} h={20} />
        <View layout={{ width: 24 }} />
        <Icon image={phone} w={22} h={22} />
      </View>
      <View layout={{ height: 0.33 }} style={{ background: HAIRLINE }} />
    </View>
  )
}

function Composer({ onSend }: { onSend: (text: string) => void }) {
  const insets = useSafeAreaInsets()
  const keyboard = useKeyboardInset()
  const input = useRef<TextInputRef>(null)
  const [hasText, setHasText] = useState(false)
  const sendTap = useTap(useMemo(() => () => {
    const text = input.current?.text.trim() ?? ''
    if (text === '') return
    onSend(text)
    input.current?.setText('')
    setHasText(false)
  }, [onSend]))
  return (
    <View style={{ background: BAR_BG }}>
      <View layout={{ height: 0.33 }} style={{ background: HAIRLINE }} />
      <View layout={{ flexDirection: 'row', alignItems: 'flex-end', paddingTop: 6, paddingBottom: 6 + insets.bottom + keyboard, paddingHorizontal: 10 }}>
        <View layout={{ height: 36, justifyContent: 'center', marginRight: 10 }}><Icon image={plus} w={22} h={22} /></View>
        <View
          layout={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', borderWidth: 0.5, minHeight: 36 }}
          style={{ background: 0xffffffff, borderColor: 0xd1d1d6ff, cornerRadius: 18 }}
        >
          <TextInput
            ref={input}
            multiline
            onTextChanged={(change) => setHasText(change.text.trim() !== '')}
            layout={{ flex: 1, height: undefined, minHeight: 35, maxHeight: 120, paddingLeft: 10, paddingRight: 4, paddingVertical: 2 }}
          />
          <View layout={{ height: 35, justifyContent: 'center', marginRight: 9 }}><Icon image={sticker} w={21} h={21} /></View>
        </View>
        {hasText ? (
          <View layout={{ height: 36, justifyContent: 'center', marginLeft: 10 }}>
            <View
              layout={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}
              style={{ background: BLUE, cornerRadius: 17 }}
              gestureRecognizers={sendTap}
            >
              <Image image={send} resizeMode="contain" layout={{ width: 17, height: 17, marginLeft: -1, marginTop: 1 }} style={{ tintColor: 0xffffffff }} />
            </View>
          </View>
        ) : (
          <View layout={{ height: 36, flexDirection: 'row', alignItems: 'center', marginLeft: 14 }}>
            <Icon image={camera} w={25} h={21} />
            <View layout={{ width: 18 }} />
            <Icon image={mic} w={17} h={24} />
          </View>
        )}
      </View>
    </View>
  )
}

function useTap(onTap: () => void) {
  return useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = onTap
    return [tap]
  }, [onTap])
}

export function App() {
  const [anchor, setAnchor] = useState<Anchor | undefined>(() => anchorFor(lastMsgRow))
  const box = useRef<ViewRef>(null)
  const keyboard = useKeyboardInset()
  useLayoutEffect(() => { listBox = box.current }, [])
  // Paging starts once the first frame is on screen (see pagingReady).
  useEffect(() => { requestAnimationFrame(() => requestAnimationFrame(() => { pagingReady = true })) }, [])

  const actions = useMemo(() => {
    let flip = false
    const pinBottom = () => { flip = !flip; setAnchor(anchorFor(lastMsgRow, flip)) }
    const append = (me: boolean, kind: 0 | 1 | 2, payload: string | number) => {
      const follow = me || isAtBottom()
      const live = atLiveEnd()
      const start = pushLive(me, kind, payload)
      if (live && (follow || win.hi - win.lo < MAX + PAGE)) {
        // Window at the live end: append the new rows (O(window)); at the bottom, drop old rows far above.
        for (let k = start; k < ROWS.length; k++) source.insertItem(source.itemCount, itemAt(k))
        win.hi = ROWS.length
        if (win.hi - win.lo >= MAX + PAGE) { win.lo = win.hi - MAX; showWindow() }
      } else if (me) {
        // Sending while reading far up: jump to the newest rows.
        win.hi = ROWS.length
        win.lo = Math.max(0, win.hi - INITIAL)
        showWindow()
      }
      // Otherwise the reader is in the history: the arrival does not touch the list (a page brings it later).
      if (follow) pinBottom()
    }
    return { pinBottom, append, send: (text: string) => append(true, 0, text) }
  }, [])

  // A new incoming message every second; we only follow it when already at the bottom.
  useEffect(() => {
    let n = 0
    const timer = setInterval(() => {
      n++
      if (n % 9 === 0) actions.append(false, 1, 1 + (n % 30))
      else if (n % 13 === 0) actions.append(false, 2, 3 + (n % 40))
      else actions.append(false, 0, ROWS[DATA.incoming[(n * 7919) % DATA.incoming.length]!]![4] as string)
    }, 1000)
    return () => clearInterval(timer)
  }, [actions])

  // Keep the latest message visible when the keyboard opens.
  const keyboardOpen = keyboard > 0
  useEffect(() => { if (keyboardOpen && isAtBottom()) actions.pinBottom() }, [keyboardOpen, actions])

  const dismiss = useTap(useMemo(() => () => { Keyboard.dismiss().catch(() => {}) }, []))

  return (
    <View layout={{ flex: 1 }} style={{ background: 0xefe7deff }}>
      <Image image={wallpaper} resizeMode="cover" layout={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <Header />
      <View ref={box} layout={{ flex: 1 }} gestureRecognizers={dismiss}>
        <List
          dataSource={source}
          renderers={renderers}
          anchorItem={anchor}
          estimatedItemSize={48}
          contentPadding={{ top: 6, bottom: 8 }}
          layout={{ flex: 1 }}
        />
      </View>
      <Composer onSend={actions.send} />
    </View>
  )
}
