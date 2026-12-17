// Port of rn/src/Row.tsx. Same geometry, same bitmaps (tails, ticks, play, waveforms, photos).
import { memo } from '@lynx-js/react';
import { dayLabel, type DayRow, type MsgRow, type Row } from './chat';
import ratios from './data/photos.json';

/** file:// (iOS app bundle) or asset:/// (Android APK) prefix of the bitmaps, set by the host in globalProps. */
export const A = (path: string) => lynx.__globalProps.assets + path;

const SHAPES = 8; // generic waveform shapes per author, as in rn/src/data/waves.ts
const DAY_H = 40;
const VOICE_H = 54;
const PHOTO_W = 260;
const PHOTO_PAD = 3;
const IMG_W = PHOTO_W - PHOTO_PAD * 2;
const gap = (r: MsgRow) => (r.first ? 8 : 2);
const imgH = (photo: string) => Math.round(Math.min(Math.max(IMG_W / (ratios as Record<string, number>)[photo], 160), 340));

export const itemType = (r: Row) => (r.kind === 'day' ? 'day' : r.m.type + (r.m.text ? 't' : ''));

// Text width inside a bubble: screen - row padding 32 - 60 - bubble padding 22. About 8.6 px per char at 17 px.
const CHARS_PER_LINE = 34;
const lines = (t: string) => t.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil((l.length + 8) / CHARS_PER_LINE)), 0);

/** Exact for fixed rows (day, voice, bare photo), close for text: the list lays out with these before a row is rendered. */
export function estimate(r: Row): number {
  if (r.kind === 'day') return DAY_H;
  const g = gap(r);
  if (r.m.type === 'voice') return g + VOICE_H;
  if (r.m.type === 'photo') return g + imgH(r.m.photo!) + PHOTO_PAD * 2 + (r.m.text ? 31 + (lines(r.m.text) - 1) * 22 : 0);
  return g + 13 + lines(r.m.text!) * 22;
}

const Tail = ({ me }: { me: boolean }) => (
  <image src={A(me ? 'ui/tail-out@3x.png' : 'ui/tail-in@3x.png')} className={me ? 'tail tail-me' : 'tail tail-them'} accessibility-element={false} />
);

const Ticks = ({ white }: { white?: boolean }) => (
  <image src={A(white ? 'ui/ticks-white@3x.png' : 'ui/ticks-read@3x.png')} className="ticks" accessibility-element={false} />
);

function Meta({ r, light }: { r: MsgRow; light?: boolean }) {
  const me = r.m.author === 'me';
  return (
    <view className={light ? 'meta meta-light' : 'meta'}>
      <text className={light ? 'time time-light' : 'time'}>{r.time}</text>
      {me && <Ticks white={light} />}
    </view>
  );
}

// Transparent copy of the meta at the end of the text: reserves room so the timestamp
// sits inside the bubble on the last line, wrapping to its own line only when needed.
const spacer = (r: MsgRow) => '  ' + r.time + (r.m.author === 'me' ? '     ' : '');

const fmtDur = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

function Bubble({ r }: { r: MsgRow }) {
  const { m } = r;
  const me = m.author === 'me';
  const cls = 'bubble ' + (me ? 'out' : 'in') + (r.tail ? (me ? ' tail-corner-me' : ' tail-corner-them') : '');

  if (m.type === 'voice') {
    return (
      <view className={cls + ' voice'}>
        <image src={A('ui/play@3x.png')} className="play" accessibility-element={false} />
        <view className="wave">
          <image src={A(`waves/${m.author}-${m.id % SHAPES}@3x.png`)} className="wave-img" accessibility-element={false} />
          <text className="dur">{fmtDur(m.duration!)}</text>
        </view>
        <Meta r={r} />
        {r.tail && <Tail me={me} />}
      </view>
    );
  }

  if (m.type === 'photo') {
    return (
      <view className={cls + ' photo-bubble'}>
        <image src={A('photos/' + m.photo)} className="photo" style={{ height: imgH(m.photo!) + 'px' }} mode="aspectFill" accessibility-element={false} />
        {m.text ? (
          <text className="caption">
            {m.text}
            <text className="spacer">{spacer(r)}</text>
          </text>
        ) : null}
        <Meta r={r} light={!m.text} />
        {r.tail && <Tail me={me} />}
      </view>
    );
  }

  return (
    <view className={cls + ' text-bubble'}>
      <text className="text">
        {m.text}
        <text className="spacer">{spacer(r)}</text>
      </text>
      <Meta r={r} />
      {r.tail && <Tail me={me} />}
    </view>
  );
}

function Day({ r }: { r: DayRow }) {
  return (
    <view className="day">
      <view className="pill">
        <text className="pill-text">{dayLabel(r.day)}</text>
      </view>
    </view>
  );
}

export const ChatRow = memo(function ChatRow({ item }: { item: Row }) {
  if (item.kind === 'day') return <Day r={item} />;
  return (
    <view className={item.m.author === 'me' ? 'row row-me' : 'row row-them'} style={{ paddingTop: gap(item) + 'px' }}>
      <Bubble r={item} />
    </view>
  );
});
