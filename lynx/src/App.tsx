// Port of rn/App.tsx: header, the windowed list over the prepared rows, the composer, one incoming message per second.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from '@lynx-js/react';
import { atLive, end, followArrival, initialWin, nextIncoming, pageDown, pageUp, pushNow, rowsIn, type Row, type Win } from './chat';
import { A, ChatRow, estimate, itemType } from './Row';

const inset = (k: 'top' | 'bottom') => (lynx.__globalProps[k] as number | undefined) ?? 0;

const Icon = ({ name, size }: { name: string; size: number }) => (
  <image src={A(`icons/${name}@3x.png`)} style={{ width: size + 4 + 'px', height: size + 4 + 'px' }} accessibility-element={false} />
);

// Header and Composer don't depend on the window: an arrival re-renders only the list.
const Header = memo(function Header() {
  return (
    <view className="header" style={{ paddingTop: inset('top') + 'px' }}>
      <view className="header-row">
        <Icon name="chevron-left" size={22} />
        <text className="unread">12</text>
        <image src={A('photos/photo_12.jpg')} className="avatar" mode="aspectFill" accessibility-element={false} />
        <view className="header-title">
          <text className="name" text-maxline="1">Camille</text>
          <text className="status">en ligne</text>
        </view>
        <Icon name="video" size={24} />
        <view style={{ width: '22px' }} />
        <Icon name="phone" size={21} />
      </view>
    </view>
  );
});

const Composer = memo(function Composer({ onSend }: { onSend: (t: string) => void }) {
  const [text, setText] = useState('');
  const send = () => {
    const t = text.trim();
    if (t) onSend(t);
    setText('');
    lynx.createSelectorQuery().select('#input').invoke({ method: 'setValue', params: { value: '' } }).exec();
  };
  return (
    <view className="composer" style={{ paddingBottom: Math.max(inset('bottom'), 8) + 'px' }}>
      <Icon name="plus" size={24} />
      <view className="input-wrap">
        <textarea id="input" className="input" maxlines={5} bindinput={(e: { detail: { value: string } }) => setText(e.detail.value)} />
        <Icon name="face-smiling" size={20} />
      </view>
      {text ? (
        <view className="send" bindtap={send} accessibility-element accessibility-label="Envoyer" accessibility-trait="button">
          <image src={A('icons/paperplane@3x.png')} style={{ width: '18px', height: '18px' }} accessibility-element={false} />
        </view>
      ) : (
        <>
          <Icon name="camera" size={22} />
          <Icon name="mic" size={22} />
        </>
      )}
    </view>
  );
});

const list = () => lynx.createSelectorQuery().select('#list');

// A row's estimated height, computed once per row object (rows are immutable). The <list-item> elements themselves are
// built on every render: handing ReactLynx the same element object again made each list update keep native memory on
// Android (about 0.3 MB per update with 250 rows; minimal repro in the PR). ChatRow's memo still skips unchanged rows.
const sizes = new WeakMap<Row, number>();
const sizeOf = (r: Row) => {
  let n = sizes.get(r);
  if (n === undefined) sizes.set(r, (n = estimate(r)));
  return n;
};

export function App() {
  const [win, setWin] = useState<Win>(initialWin);
  // Bounded slice of the prepared rows: an arrival costs O(window), never O(history).
  const data = useMemo(() => rowsIn(win), [win]);
  const nearEnd = useRef(true);
  // scroll to the newest row once the list has laid it out; at launch without animation, because
  // initial-scroll-index places the end from estimated heights and lands a few px short
  const follow = useRef<'jump' | 'smooth' | null>('jump');
  const settled = useRef(false); // the launch jump to the newest message is done

  useEffect(() => {
    const t = setInterval(() => {
      const prevEnd = end();
      pushNow('them', nextIncoming());
      setWin((w) => {
        const n = followArrival(w, prevEnd, nearEnd.current);
        if (n !== w && nearEnd.current) follow.current = 'smooth';
        return n; // same object -> no render, no list work
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // Follow the live end once the list has laid the new rows out (their real heights, not the estimates).
  const onLayout = useCallback(() => {
    const how = follow.current;
    if (!how) return;
    follow.current = null;
    list()
      .invoke({
        method: 'scrollToPosition',
        params: { position: 0, itemKey: 'end', alignTo: 'bottom', smooth: how === 'smooth' },
        // at launch, the next page of older rows (INITIAL) once the list sits at the newest message, not before:
        // added while the first jump is still pending, it could leave the list above the end on a busy phone
        success: how === 'jump' ? () => ((settled.current = true), setWin(pageUp)) : undefined,
      })
      .exec();
  }, []);

  const onSend = useCallback((text: string) => {
    const prevEnd = end();
    pushNow('me', text);
    follow.current = 'smooth';
    setWin((w) => (w.hi === prevEnd ? followArrival(w, prevEnd, true) : initialWin()));
  }, []);

  const onScroll = useCallback((e: { detail: { scrollTop: number; scrollHeight: number; listHeight: number } }) => {
    const d = e.detail;
    nearEnd.current = d.scrollHeight - d.scrollTop - d.listHeight < 120;
  }, []);
  // Older pages only once the launch jump is done: the first window (INITIAL) is shorter than the threshold, so the list
  // asks for one right away, and paging before the jump moved the window off the newest message.
  const onUpper = useCallback(() => (settled.current ? setWin(pageUp) : undefined), []);
  const onLower = useCallback(() => setWin((w) => (atLive(w) ? w : pageDown(w))), []);

  return (
    <view className="screen">
      <Header />
      <list
        id="list"
        className="list"
        custom-list-name="list-container"
        list-type="single"
        span-count={1}
        scroll-orientation="vertical"
        initial-scroll-index={data.length}
        upper-threshold-item-count={60 /* about 5+ screens of rows: PROMPT.md rule 4 */}
        lower-threshold-item-count={12}
        scroll-event-throttle={100}
        bindscroll={onScroll}
        bindscrolltoupper={onUpper}
        bindscrolltolower={onLower}
        bindlayoutcomplete={onLayout}
      >
        {data.map((r) => (
          <list-item key={r.key} item-key={r.key} reuse-identifier={itemType(r)} estimated-main-axis-size-px={sizeOf(r)}>
            <ChatRow item={r} />
          </list-item>
        ))}
        {/* the list's bottom padding (8 px under the newest bubble), as an item so scrollToPosition can target it */}
        <list-item key="end" item-key="end" reuse-identifier="end" estimated-main-axis-size-px={8}>
          <view style={{ height: '8px' }} />
        </list-item>
      </list>
      <Composer onSend={onSend} />
    </view>
  );
}
