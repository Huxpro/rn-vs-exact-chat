import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  createListDataSource, Image, Keyboard, List, TapGestureRecognizer, Text, TextInput, View,
  useKeyboardInset, useSafeAreaInsets,
  type ListItem, type ListRenderers, type TextInputRef, type ViewRef,
} from 'nitro-ui-renderer'
import { TextMeasure } from 'app-textmeasure'
import { MESSAGES_JSON } from './generated/messages'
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
// Exact row heights (no self-sizing while scrolling): text is measured natively like <Text>.
const measurer = new TextMeasure()
const BUBBLE_MAX = Math.floor(0.8 * (measurer.screenWidth - 28)) // row padding 14 + 14
const TEXT_W = BUBBLE_MAX - 18 // bubble padding 9 + 9
const CAPTION_W = PHOTO_W - 12 // photo bubble inner width minus caption padding 6 + 6

type Msg = { id: number; me: boolean; t: number; text?: string; photo?: number; duration?: number; first: boolean }
type Rows = { day: string; text: Msg; photo: Msg; voice: Msg }
type Tuple = [me: 0 | 1, t: number, kind: 0 | 1 | 2, payload: string | number, caption?: string]

// ---------- formatting (cheap, no Intl) ----------
const pad = (n: number) => (n < 10 ? '0' + n : '' + n)
const clock = (t: number) => { const d = new Date(t * 1000); return pad(d.getHours()) + ':' + pad(d.getMinutes()) }
const dayNumber = (t: number) => { const d = new Date(t * 1000); return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate() }
const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
function dayLabel(t: number): string {
  const d = new Date(t * 1000)
  const today = new Date()
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  const n = dayNumber(t)
  if (n === dayNumber(today.getTime() / 1000)) return "Aujourd'hui"
  if (n === dayNumber(yesterday.getTime() / 1000)) return 'Hier'
  const label = `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
  return d.getFullYear() === today.getFullYear() ? label : `${label} ${d.getFullYear()}`
}
const duration = (s: number) => `${Math.floor(s / 60)}:${pad(s % 60)}`
// Reserve room on the last line for the time (+ ticks): non-breaking figure spaces, closed by a
// blank braille glyph so the run is not trimmed as trailing whitespace. Same trick WhatsApp uses.
const SPACER_IN = '    ⠀'
const SPACER_OUT = '      ⠀'

// ---------- data ----------
const source = createListDataSource<Rows>()
let lastMsg: Msg | undefined
let nextId = 1
const theirTexts: string[] = []

const withSpacer = (msg: Msg) => msg.text + (msg.me ? SPACER_OUT : SPACER_IN)

/** textHeight: measured height of msg.text (with spacer) at its bubble width. */
function rowsFor(msg: Msg, out: ListItem<Rows>[], textHeight = 0) {
  const day = dayNumber(msg.t)
  const newDay = lastMsg === undefined || dayNumber(lastMsg.t) !== day
  if (newDay) out.push({ type: 'day', key: 'd' + day, data: dayLabel(msg.t), height: 40 })
  msg.first = newDay || lastMsg!.me !== msg.me
  lastMsg = msg
  const top = msg.first ? 6 : 2
  const key = '' + msg.id
  if (msg.photo !== undefined) {
    const photoH = Math.round(PHOTO_W * PHOTO_RATIOS[msg.photo]!)
    const h = top + 6 + photoH + (msg.text === undefined ? 0 : 5 + 4 + textHeight)
    out.push({ type: 'photo', key, data: msg, height: h })
  } else if (msg.duration !== undefined) {
    out.push({ type: 'voice', key, data: msg, height: top + 54 })
  } else {
    out.push({ type: 'text', key, data: msg, height: top + 6 + 7 + textHeight })
  }
}

/** Measures all texts of one width in a single native call. */
function measure(msgs: Msg[]): number[] {
  const texts: string[] = [], captions: string[] = []
  for (const m of msgs) if (m.text !== undefined) (m.photo === undefined ? texts : captions).push(withSpacer(m))
  const th = measurer.heights(texts, FONT, TEXT_W), ch = measurer.heights(captions, FONT, CAPTION_W)
  let ti = 0, ci = 0
  return msgs.map((m) => (m.text === undefined ? 0 : m.photo === undefined ? th[ti++]! : ch[ci++]!))
}

function loadHistory() {
  const tuples = JSON.parse(MESSAGES_JSON) as Tuple[]
  const msgs: Msg[] = []
  for (const [me, t, kind, payload, caption] of tuples) {
    const msg: Msg = { id: nextId++, me: me === 1, t, first: false }
    if (kind === 0) { msg.text = payload as string; if (!msg.me) theirTexts.push(msg.text) }
    else if (kind === 1) { msg.photo = payload as number; msg.text = caption }
    else msg.duration = payload as number
    msgs.push(msg)
  }
  const heights = measure(msgs)
  const rows: ListItem<Rows>[] = []
  msgs.forEach((m, i) => rowsFor(m, rows, heights[i]))
  source.replaceData(rows)
}
loadHistory()

// ---------- "am I at the bottom?" without scroll events ----------
// ponytail: List exposes no scroll offset, so we read the last row's on-screen frame instead.
// Upgrade path: an onScroll/contentOffset API on List, if NitroUI adds one.
const rowViews = new Map<string, ViewRef>()
let listBox: ViewRef | null = null
function isAtBottom(): boolean {
  const row = lastMsg && rowViews.get('' + lastMsg.id)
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
      <Text fontSize={11} color={light ? 0xffffffff : META}>{clock(msg.t)}</Text>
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
          layout={{ width: PHOTO_W, height: Math.round(PHOTO_W * PHOTO_RATIOS[n]!), overflow: 'hidden' }}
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
  day: ({ item }) => (
    <View layout={{ height: 40, alignItems: 'center', justifyContent: 'center' }}>
      <View layout={{ paddingHorizontal: 10, paddingVertical: 4 }} style={{ background: 0xffffffe6, cornerRadius: 8, boxShadow: [{ offsetX: 0, offsetY: 0.5, blurRadius: 0.5, color: 0x0000001f }] }}>
        <Text fontSize={12.5} fontWeight="medium" color={0x54656fff}>{item.data}</Text>
      </View>
    </View>
  ),
  text: ({ item }) => <TextRow msg={item.data} />,
  photo: ({ item }) => <PhotoRow msg={item.data} />,
  voice: ({ item }) => <VoiceRow msg={item.data} />,
}

// ---------- screen ----------
type Anchor = { type: keyof Rows; key: string; alignment: number }
const anchorFor = (msg: Msg, flip = false): Anchor => ({
  type: msg.photo !== undefined ? 'photo' : msg.duration !== undefined ? 'voice' : 'text',
  key: '' + msg.id,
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
  const [anchor, setAnchor] = useState<Anchor | undefined>(() => anchorFor(lastMsg!))
  const box = useRef<ViewRef>(null)
  const keyboard = useKeyboardInset()
  useLayoutEffect(() => { listBox = box.current }, [])

  const actions = useMemo(() => {
    let flip = false
    const pinBottom = () => { flip = !flip; setAnchor(anchorFor(lastMsg!, flip)) }
    const append = (msg: Msg) => {
      const follow = msg.me || isAtBottom()
      const rows: ListItem<Rows>[] = []
      rowsFor(msg, rows, measure([msg])[0])
      for (const row of rows) source.insertItem(source.itemCount, row)
      if (follow) pinBottom()
    }
    return { pinBottom, append, send: (text: string) => append({ id: nextId++, me: true, t: Date.now() / 1000, text, first: false }) }
  }, [])

  // A new incoming message every second; we only follow it when already at the bottom.
  useEffect(() => {
    let n = 0
    const timer = setInterval(() => {
      n++
      const msg: Msg = { id: nextId++, me: false, t: Date.now() / 1000, first: false }
      if (n % 9 === 0) msg.photo = 1 + (n % 30)
      else if (n % 13 === 0) msg.duration = 3 + (n % 40)
      else msg.text = theirTexts[(n * 7919) % theirTexts.length]
      actions.append(msg)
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
