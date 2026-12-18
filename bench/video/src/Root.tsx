// The four apps on an iOS Simulator and an Android emulator, cut from the measuring session's recordings.
// Every time and message number shown comes from public/data.json, written by prepare.py from the measurements.
import React from 'react';
import { AbsoluteFill, Composition, Freeze, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import data from '../public/data.json';

const FPS = 60;
const W = 1920;
const H = 1080;
const APPS = ['rn', 'exact', 'nitro', 'lynx'] as const;
type App = (typeof APPS)[number];
const NAME: Record<App, string> = { rn: 'React Native', exact: 'Exact', nitro: 'Nitro UI', lynx: 'Lynx' };
const GREEN = '#30d158';
const GREY = '#8e8e93';
const f = (s: number) => Math.round(s * FPS);
const ms = (s: number) => `${Math.round(s * 1000)} ms`;
const sec = (s: number) => `${s.toFixed(1)} s`;
const num = (n: number) => n.toLocaleString('en-US');

type Launch = { skip: number; pre: number; real: number; slowFrom: number; slowLen: number; slow: number; apps: Record<App, { visible: number; complete: number }> };
type Robot = { real: number; fast: number; end: number; apps: Record<App, { message1: number | null; oldest: (number | null)[] }> };
const D = data as unknown as { ios_launch: Launch; android_launch: Launch; ios_robot: Robot; android_robot: Robot };

// ---- pieces

const Frame: React.FC<{ title: string; footer: string; children: React.ReactNode }> = ({ title, footer, children }) => (
  <AbsoluteFill style={{ background: '#111316', fontFamily: '-apple-system, "SF Pro Display", Helvetica, sans-serif' }}>
    <div style={{ position: 'absolute', top: 34, width: '100%', textAlign: 'center', color: 'white', fontSize: 42, fontWeight: 700 }}>{title}</div>
    <div style={{ position: 'absolute', top: 112, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 56 }}>{children}</div>
    <div style={{ position: 'absolute', bottom: 22, width: '100%', textAlign: 'center', color: '#5c5c60', fontSize: 18 }}>{footer}</div>
  </AbsoluteFill>
);

const Phone: React.FC<{ src: string; name: string; line: string; done: boolean; badge?: string; android: boolean; hold?: number }> = ({
  src, name, line, done, badge, android, hold,
}) => {
  const w = 330;
  const h = Math.round(w * (android ? 2424 / 1080 : 2622 / 1206));
  const video = <OffthreadVideo src={staticFile(src)} muted style={{ width: w, height: h, display: 'block' }} />;
  return (
    <div style={{ width: w + 20, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'relative', padding: 10, borderRadius: android ? 34 : 50, background: '#2a2a2e', boxShadow: '0 0 0 2px #3a3a3e' }}>
        <div style={{ borderRadius: android ? 26 : 42, overflow: 'hidden', width: w, height: h, background: 'black' }}>
          {hold != null ? <Freeze frame={hold}>{video}</Freeze> : video}
        </div>
        {badge && (
          <div style={{ position: 'absolute', top: '46%', left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
            <div style={{ background: 'rgba(0,0,0,0.82)', color: 'white', fontSize: 24, fontWeight: 700, padding: '8px 16px', borderRadius: 10, border: `2px solid ${GREEN}` }}>
              ✓ {badge}
            </div>
          </div>
        )}
      </div>
      <div style={{ color: 'white', fontSize: 30, fontWeight: 650, marginTop: 14 }}>{name}</div>
      <div style={{ color: done ? GREEN : GREY, fontSize: 25, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{line}</div>
    </div>
  );
};

// ---- sections

const LaunchPart: React.FC<{ plat: 'ios' | 'android'; slow?: boolean; title: string; footer: string }> = ({ plat, slow, title, footer }) => {
  const frame = useCurrentFrame();
  const L = plat === 'ios' ? D.ios_launch : D.android_launch;
  const t = slow ? L.slowFrom + (frame / FPS) * L.slow : frame / FPS - L.pre; // seconds since t0 + skip (iOS: since the empty app's first frame)
  const plus = L.skip > 0 ? '+' : '';
  return (
    <Frame title={title} footer={footer}>
      {APPS.map((a) => {
        const v = L.apps[a].visible;
        const done = t >= v;
        return (
          <Phone key={a} android={plat === 'android'} src={`${plat}-launch${slow ? '-slow' : ''}-${a}.mp4`} name={NAME[a]}
            done={done} line={done ? `Messages · ${plus}${ms(v)}` : `${plus}${ms(Math.max(0, t))}`} />
        );
      })}
    </Frame>
  );
};

const oldestAt = (r: Robot['apps'][App], t: number) => {
  const s = r.oldest;
  for (let i = Math.min(s.length - 1, Math.floor(t * 10)); i >= 0; i--) if (s[i] != null) return s[i] as number;
  return null;
};

const RobotPart: React.FC<{ plat: 'ios' | 'android'; part: 'real' | 'fast' | 'hold'; title: string; footer: string }> = ({ plat, part, title, footer }) => {
  const frame = useCurrentFrame();
  const R = plat === 'ios' ? D.ios_robot : D.android_robot;
  const t = part === 'real' ? frame / FPS : part === 'fast' ? R.real + (frame / FPS) * R.fast : R.end;
  return (
    <Frame title={title} footer={footer}>
      {APPS.map((a) => {
        const r = R.apps[a];
        const reached = r.message1 != null && t >= r.message1;
        const oldest = oldestAt(r, Math.min(t, R.end));
        const line = reached ? `Message 1 · ${sec(r.message1!)}` : `${sec(Math.min(t, R.end))} · at message ${oldest == null ? '…' : num(oldest)}`;
        return (
          <Phone key={a} android={plat === 'android'} src={`${plat}-robot${part === 'real' ? '' : '-fast'}-${a}.mp4`} name={NAME[a]}
            done={reached} line={part === 'hold' && !reached ? `Not reached · got to ${oldest == null ? '…' : num(oldest)}` : line}
            badge={reached ? `Message 1 · ${sec(r.message1!)}` : undefined} hold={part === 'hold' ? f((R.end - R.real) / R.fast) - 2 : undefined} />
        );
      })}
    </Frame>
  );
};

const Card: React.FC<{ title: string; lines: string[] }> = ({ title, lines }) => (
  <AbsoluteFill style={{ background: '#111316', justifyContent: 'center', alignItems: 'center', fontFamily: '-apple-system, Helvetica, sans-serif' }}>
    <div style={{ color: 'white', fontSize: 64, fontWeight: 800, textAlign: 'center' }}>{title}</div>
    {lines.map((l) => (
      <div key={l} style={{ color: GREY, fontSize: 30, marginTop: 18, textAlign: 'center' }}>{l}</div>
    ))}
  </AbsoluteFill>
);

const Summary: React.FC = () => {
  const rows: [string, string[]][] = [
    ['iOS · robot to message 1', ['not reached', 'not reached', '3 of 3', '3 of 3']],
    ['iOS · frames with readable messages', ['57–63%', '95–97%', '98%', '97–98%']],
    ['iOS · CPU at rest', ['2.3–2.4%', '2.1–2.3%', '0.8–0.9%', '2.8–3.1%']],
    ['Android · messages visible at launch', ['433 ms', '267–317 ms', '500–550 ms', '467–633 ms']],
    ['Android · frames with readable messages', ['89–92%', '97–99%', '96–98%', '97–98%']],
    ['Android · CPU at rest', ['11.8–12.0%', '—*', '6.3–6.4%', '5.4–7.2%']],
  ];
  return (
    <AbsoluteFill style={{ background: '#111316', padding: '70px 110px', fontFamily: '-apple-system, Helvetica, sans-serif' }}>
      <div style={{ color: 'white', fontSize: 46, fontWeight: 800, marginBottom: 36 }}>Same session, 3 robot passes per app</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr repeat(4, 1fr)', rowGap: 22, columnGap: 20, fontSize: 28 }}>
        <div />
        {APPS.map((a) => (
          <div key={a} style={{ color: 'white', fontWeight: 700 }}>{NAME[a]}</div>
        ))}
        {rows.map(([k, v]) => (
          <React.Fragment key={k}>
            <div style={{ color: GREY }}>{k}</div>
            {v.map((x, i) => (
              <div key={i} style={{ color: 'white', fontVariantNumeric: 'tabular-nums' }}>{x}</div>
            ))}
          </React.Fragment>
        ))}
      </div>
      <div style={{ color: '#5c5c60', fontSize: 20, marginTop: 40 }}>
        A Mac's simulator and emulator, not phones: compare the apps with each other only. * Exact's Android build shows no incoming messages. Details and every run: bench/results/sim.
      </div>
    </AbsoluteFill>
  );
};

// ---- timeline

const IOS_FOOT = 'iPhone 18 Pro Simulator (iOS 27.2), Release builds, same Mac, same session.';
const AND_FOOT = 'Android 17 emulator (API 37, arm64), Release builds compiled ahead of time, same Mac, same session.';

const parts = (() => {
  const il = D.ios_launch, al = D.android_launch, ir = D.ios_robot, ar = D.android_robot;
  return [
    { d: 3, el: <Card title="React Native · Exact · Nitro UI · Lynx" lines={['The same chat app, 10,000 messages, one incoming per second', 'iOS Simulator and Android emulator, one session']} /> },
    { d: 1.6, el: <Card title="iOS Simulator" lines={[]} /> },
    { d: il.pre + il.real, el: <LaunchPart plat="ios" title="Launch" footer={`${IOS_FOOT} The simulator's own start of a process (${sec(il.skip)}: an empty app's tap to first frame) cut out; clock = time beyond it. Each app's median of 4 launches.`} /> },
    { d: il.slowLen / il.slow, el: <LaunchPart plat="ios" slow title={`Launch · ${Math.round(1 / il.slow)}× slower`} footer={`${IOS_FOOT} From ${sec(il.skip)} after the tap.`} /> },
    { d: ir.real, el: <RobotPart plat="ios" part="real" title="Robot scroll to the top" footer={`${IOS_FOOT} One fling of 500 pt every 0.17 s (PROTOCOL.md). Message numbers read from the recording.`} /> },
    { d: (ir.end - ir.real) / ir.fast, el: <RobotPart plat="ios" part="fast" title={`Robot scroll · ${ir.fast}× faster`} footer={IOS_FOOT} /> },
    { d: 2.5, el: <RobotPart plat="ios" part="hold" title="To message 1 of 10,000: 25 s of flings" footer={IOS_FOOT} /> },
    { d: 1.6, el: <Card title="Android emulator" lines={[]} /> },
    { d: al.pre + al.real, el: <LaunchPart plat="android" title="Launch" footer={`${AND_FOOT} Clock from the frame the launch leaves the home screen. Each app's median launch.`} /> },
    { d: al.slowLen / al.slow, el: <LaunchPart plat="android" slow title={`Launch · ${Math.round(1 / al.slow)}× slower`} footer={AND_FOOT} /> },
    { d: ar.real, el: <RobotPart plat="android" part="real" title="Robot scroll to the top" footer={`${AND_FOOT} One swipe every 0.17 s, slower than the iOS flings: no app gets to message 1 in 25 s.`} /> },
    { d: (ar.end - ar.real) / ar.fast, el: <RobotPart plat="android" part="fast" title={`Robot scroll · ${ar.fast}× faster`} footer={AND_FOOT} /> },
    { d: 2.5, el: <RobotPart plat="android" part="hold" title="How far in 25 s of swipes" footer={AND_FOOT} /> },
    { d: 6, el: <Summary /> },
  ];
})();

const FourApps: React.FC = () => {
  let at = 0;
  return (
    <AbsoluteFill>
      {parts.map((p, i) => {
        const from = at;
        at += f(p.d);
        return (
          <Sequence key={i} from={from} durationInFrames={f(p.d)}>
            {p.el}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => (
  <Composition id="FourApps" component={FourApps} durationInFrames={parts.reduce((n, p) => n + f(p.d), 0)} fps={FPS} width={W} height={H} />
);
