// Minimal repro (ReactLynx 0.129.5, Lynx 4.2.0, Android): a <list> of 250 plain text rows, one row appended per second,
// each row's <list-item> element built once and handed to ReactLynx again on every render (a WeakMap per row).
// The process's native heap grows by about 0.3 MB per render and never comes back (`adb shell dumpsys meminfo <pid>`).
// Building the elements on every render instead (rows.map(r => <list-item …>)) keeps it flat. MODE 'static' keeps the
// same timer and state update with unchanged rows: flat too.
// Build: npx rspeedy build -c repro/lynx.config.ts, then put dist-repro/main.lynx.bundle in the Android host's assets.
import { root, useEffect, useState } from '@lynx-js/react';
const MODE: string = 'append';

const make = (n: number) => Array.from({ length: n }, (_, i) => ({ key: 'r' + i, text: 'Row ' + i + ' lorem ipsum dolor sit amet' }));

const items = new WeakMap<object, ReturnType<typeof App>>();
function item(r: { key: string; text: string }) {
  let e = items.get(r);
  if (!e) {
    e = (<list-item key={r.key} item-key={r.key} estimated-main-axis-size-px={30}><text style={{ fontSize: '17px', padding: '6px 12px' }}>{r.text}</text></list-item>);
    items.set(r, e);
  }
  return e;
}
function App() {
  const [rows, setRows] = useState(() => make(250));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => {
      if (MODE === 'static') setTick((x) => x + 1);
      else setRows((r) => r.concat({ key: 'r' + r.length, text: 'Row ' + r.length + ' lorem ipsum dolor sit amet' }));
    }, 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <view style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <text style={{ fontSize: '14px', padding: '60px 12px 8px 12px' }}>{`rows ${rows.length} tick ${tick}`}</text>
      <list custom-list-name="list-container" list-type="single" span-count={1} scroll-orientation="vertical" style={{ flex: 1 }}>
        {rows.map(item)}
      </list>
    </view>
  );
}
root.render(<App />);
