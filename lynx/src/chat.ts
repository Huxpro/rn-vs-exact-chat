// Port of rn/src/chat.ts (PROMPT.md rules): the same parsing, rows, window and incoming stream.
// Lynx-specific: INITIAL (below).

export type Message = {
  id: number;
  author: 'me' | 'them';
  timestamp: string;
  type: 'text' | 'photo' | 'voice';
  text?: string;
  photo?: string;
  duration?: number;
};

/** `day` is a UTC day index in data space; the label adds SHIFT_DAYS at render time. */
export type DayRow = { kind: 'day'; key: string; day: number };
export type MsgRow = {
  kind: 'msg';
  key: string;
  m: Message;
  day: number;
  time: string; // "HH:MM"
  first: boolean; // first of a same-author group -> bigger top gap
  tail: boolean; // last of a same-author group -> bubble tail
};
export type Row = DayRow | MsgRow;

const DAY = 86_400_000;
const pad = (n: number) => (n < 10 ? '0' + n : '' + n);

// "Wall clock" ms: data timestamps are read as local wall time (UTC getters), and "now"
// is converted into the same space, so day maths never touches timezones.
const wallNow = () => Date.now() - new Date().getTimezoneOffset() * 60_000;
const todayIdx = () => Math.floor(wallNow() / DAY);

/**
 * The conversation as shipped: data/messages.json, an unchanged file in the app; the host reads it at launch and hands
 * its text to both threads in globalProps, and the app parses it here.
 * Lynx-specific: ReactLynx renders the first frame on the main thread and the first screen waits for both threads'
 * scripts, so at launch each thread parses only the newest TAIL messages, cut from the end of the text at object
 * boundaries (messages.json is the generator's pretty-printed array: each element starts a line with " {", and a raw
 * newline can't occur inside a JSON string). The background thread parses the whole text after the first screen,
 * the first time an older message or the incoming stream needs it (full()).
 */
const TOTAL_TEXT: string = lynx.__globalProps.messages; // data/messages.json, read from the app's files by the host
const TAIL = 52; // the first window (INITIAL rows) needs at most INITIAL messages, plus their older neighbour
function parseTail(k: number): Message[] | null {
  let at = TOTAL_TEXT.length;
  for (let n = 0; n < k; n++) {
    at = TOTAL_TEXT.lastIndexOf('\n {', at - 1);
    if (at < 0) return null;
  }
  return JSON.parse('[' + TOTAL_TEXT.slice(at, TOTAL_TEXT.lastIndexOf('}') + 1) + ']');
}
const tail = parseTail(TAIL);
// ids run 1..N in file order (data/README.md), so the last id is the message count
let MSGS: Message[] = tail ? new Array(tail[tail.length - 1].id) : JSON.parse(TOTAL_TEXT);
let parsed = !tail;
if (tail) tail.forEach((m, j) => (MSGS[MSGS.length - tail.length + j] = m));
/** Message i, parsing the whole text first if i is older than the launch tail. */
function msg(i: number): Message {
  if (!parsed && MSGS[i] === undefined) full();
  return MSGS[i];
}
function full() {
  if (parsed) return;
  parsed = true;
  const all: Message[] = JSON.parse(TOTAL_TEXT);
  for (let i = 0; i < all.length; i++) if (MSGS[i] === undefined) MSGS[i] = all[i]; // keep the tail's objects
}
const dayOf = (i: number) => Math.floor(Date.parse(msg(i).timestamp) / DAY);

// Shift whole days so the last day of the file is yesterday. Only this offset is computed at launch.
const SHIFT_DAYS = todayIdx() - 1 - dayOf(MSGS.length - 1);

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const WD_SHORT = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Label for a data-space day index. */
export function dayLabel(dataDay: number): string {
  const day = dataDay + SHIFT_DAYS;
  const diff = todayIdx() - day;
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return 'Hier';
  const d = new Date(day * DAY);
  if (diff < 7) return cap(WEEKDAYS[d.getUTCDay()]);
  const base = `${cap(WD_SHORT[d.getUTCDay()])} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return d.getUTCFullYear() === new Date(wallNow()).getUTCFullYear() ? base : `${base} ${d.getUTCFullYear()}`;
}

/** Row for file message i; grouping only looks at its two neighbours, so pages are independent. */
function msgRow(i: number): MsgRow {
  const m = msg(i);
  const ms = Date.parse(m.timestamp);
  const day = Math.floor(ms / DAY);
  const prev = i > 0 ? msg(i - 1) : undefined;
  const next = i + 1 < MSGS.length ? msg(i + 1) : undefined;
  const d = new Date(ms);
  return {
    kind: 'msg',
    key: '' + m.id,
    m,
    day,
    time: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()),
    first: !prev || dayOf(i - 1) !== day || prev.author !== m.author,
    tail: !next || dayOf(i + 1) !== day || next.author !== m.author,
  };
}

/**
 * Prepared rows only: the newest file messages at launch, older pages as they are loaded, plus
 * live ones. Positions are stable: rows[0] sits at position `start`, which goes down (below 0)
 * as older pages are prepared, so windows never shift. Live arrivals are appended.
 */
let rows: Row[] = [];
let start = 0;
let unprepared = MSGS.length; // file messages [0, unprepared) have no row yet

export const end = () => start + rows.length;
export const rowsIn = (w: Win) => rows.slice(w.lo - start, w.hi - start);

/** Prepares older file messages until position `pos` exists (or message 1 is reached). */
function prepareTo(pos: number) {
  if (start <= pos || unprepared === 0) return;
  const chunk: Row[] = []; // built newest-first, then reversed
  while (start - chunk.length > pos && unprepared > 0) {
    const i = --unprepared;
    const r = msgRow(i);
    chunk.push(r);
    if (i === 0 || dayOf(i - 1) !== r.day) chunk.push({ kind: 'day', key: 'd' + r.day, day: r.day });
  }
  rows = chunk.reverse().concat(rows);
  start -= chunk.length;
}

let nextId = MSGS[MSGS.length - 1].id + 1;

/** O(1): appends a message sent/received now (plus a day row if the day changed). */
export function pushNow(author: Message['author'], text: string) {
  const wall = wallNow();
  const day = Math.floor(wall / DAY) - SHIFT_DAYS;
  const last = rows[rows.length - 1];
  let first = true;
  if (last.day !== day) {
    rows.push({ kind: 'day', key: 'd' + day, day });
  } else if (last.kind === 'msg' && last.m.author === author) {
    first = false;
    rows[rows.length - 1] = { ...last, tail: false }; // new object so the list re-renders it
  }
  const d = new Date(wall);
  rows.push({
    kind: 'msg',
    key: '' + nextId,
    m: { id: nextId++, author, timestamp: d.toISOString(), type: 'text', text },
    day,
    time: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()),
    first,
    tail: true,
  });
}

/** The k-th call returns the k-th text message by "them" in file order, cycling. O(1) amortized. */
let incomingCursor = 0;
export function nextIncoming(): string {
  for (;;) {
    const m = msg(incomingCursor);
    incomingCursor = (incomingCursor + 1) % MSGS.length;
    if (m.author === 'them' && m.type === 'text') return m.text!;
  }
}

// ---- window over the prepared rows that the list renders: [lo, hi) ----
// Rows in the first frame. Fewer than the other apps' 200: Lynx's first frame builds every row of the window on the UI
// thread, not only the visible ones (on the Android emulator, 200 rows took about 120 ms more than 50). 50 rows are
// about four screens; App pages in the next 200 right after the first frame.
export const INITIAL = 50;
export const PAGE = 200; // rows added per scrolltoupper / scrolltolower
export const MAX = 600; // window cap: an arrival or a page load never touches more than this

export type Win = { lo: number; hi: number };
export const initialWin = (): Win => {
  prepareTo(end() - INITIAL);
  return { lo: Math.max(start, end() - INITIAL), hi: end() };
};
export const atLive = (w: Win) => w.hi === end();
/** True once the window starts at message 1. */
export const atFirst = (w: Win) => unprepared === 0 && w.lo === start;

// At launch: prepare only the newest window.
prepareTo(-INITIAL);

/** After a push: a window that was showing the live end follows it, otherwise it doesn't move. */
export function followArrival(w: Win, prevEnd: number, nearEnd: boolean): Win {
  if (w.hi !== prevEnd) return w; // reading history: the arrival is not in the list, zero list work
  const hi = end();
  if (hi - w.lo <= MAX + PAGE) return { lo: w.lo, hi };
  // window full: at the bottom, trim old rows far above in one chunk (the list's anchor keeps the view still);
  // reading higher up, detach from the live end instead (scrolltolower brings arrivals back later)
  return nearEnd ? { lo: hi - MAX, hi } : w;
}

export function pageUp(w: Win): Win {
  prepareTo(w.lo - PAGE); // idempotent: older messages are prepared when their page is loaded
  const lo = Math.max(start, w.lo - PAGE);
  if (lo === w.lo) return w;
  return { lo, hi: Math.min(w.hi, lo + MAX) }; // drop rows far below the viewport
}

export function pageDown(w: Win): Win {
  if (w.hi === end()) return w;
  const hi = Math.min(end(), w.hi + PAGE);
  return { lo: Math.max(w.lo, hi - MAX), hi }; // drop rows far above the viewport
}
