// The 27 share card templates. Each one is drawn on a 390 x 693 grid and scaled to fit by the screen that shows it.
import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type TextStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Polyline, RadialGradient, Rect, Stop, Text as SvgText, TextPath } from 'react-native-svg';

import { MuscleMap } from './figure/Figure';
import { durationText, kgText, statItems, type CardData, type Palette, type Show } from './shareCardCore';
import { font } from './theme';

export type ArtProps = { d: CardData; show: Show; c: Palette };

export const DK = '#0A0A0B';
const GREY = '#8A8A92';
export const SH: TextStyle = { textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } };

// ---- small pieces
type TxProps = { children: ReactNode; size: number; col: string; kind?: 'disp' | 'bold' | 'semi' | 'body'; style?: StyleProp<TextStyle>; fit?: boolean; lines?: number };
export function Tx({ children, size, col, kind = 'body', style, fit, lines }: TxProps) {
  const family = kind === 'disp' ? font.display : kind === 'bold' ? font.bold : kind === 'semi' ? font.semibold : font.body;
  return (
    <Text
      allowFontScaling={false}
      adjustsFontSizeToFit={fit}
      numberOfLines={fit ? 1 : lines}
      style={[{ fontFamily: family, fontSize: size, lineHeight: Math.round(size * (kind === 'disp' ? 1.12 : 1.3)), color: col, includeFontPadding: false }, style]}
    >
      {children}
    </Text>
  );
}
export const Brand = ({ col, size = 12, sp = 2, extra = '' }: { col: string; size?: number; sp?: number; extra?: string }) => (
  <Tx size={size} col={col} kind="bold" style={{ letterSpacing: sp }}>{`IRRITATOR${extra}`}</Tx>
);
const Stat = ({ label, value, size = 40, col, align = 'flex-start', shadow = true }: { label: string; value: string; size?: number; col: string; align?: 'flex-start' | 'center' | 'flex-end'; shadow?: boolean }) => (
  <View style={{ alignItems: align }}>
    <Tx size={11} col={col} kind="semi" style={{ letterSpacing: 0.8, textTransform: 'uppercase', opacity: 0.85 }}>{label}</Tx>
    <Tx size={size} col={col} kind="disp" style={shadow ? SH : undefined}>{value}</Tx>
  </View>
);
export const abs = (s: object) => ({ position: 'absolute' as const, ...s });
const Foot = ({ d, show, c, bottom = 70, size = 28 }: ArtProps & { bottom?: number; size?: number }) => {
  const items = statItems(d, show);
  if (!items.length) return null;
  return (
    <View style={abs({ left: 28, right: 28, bottom, flexDirection: 'row', justifyContent: 'space-between' })}>
      {items.map((x) => <Stat key={x.label} label={x.label} value={x.value} size={size} col={c.ink} />)}
    </View>
  );
};
const nameOr = (d: CardData, show: Show, fallback: string) => (show.name ? d.title : fallback);
const dateLine = (d: CardData, show: Show) => (show.date ? d.dateLong : '');
const PrLine = ({ d, show, c, style }: ArtProps & { style?: object }) =>
  show.pr && d.pr ? (
    <View style={[{ alignSelf: 'flex-start', backgroundColor: c.accent, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }, style]}>
      <Tx size={13} col={DK} kind="bold">{`NEW PR · ${d.pr.name} ${d.pr.value}`}</Tx>
    </View>
  ) : null;
const Figure = ({ d, w }: { d: CardData; w: number }) =>
  d.primary.length ? (
    <View style={{ width: w }}>
      <MuscleMap mini primary={d.primary} secondary={d.secondary} label={`Muscles worked today: ${d.muscleLine}`} />
    </View>
  ) : null;

// ---- stats templates
function T1({ d, show, c }: ArtProps) {
  const items = statItems(d, show);
  return (
    <View style={abs({ left: 28, right: 28, bottom: 90, gap: 18 })}>
      <View>
        <Brand col={c.accent} />
        {show.name ? <Tx size={46} col={c.ink} kind="disp" fit style={SH}>{d.title}</Tx> : null}
        {show.date ? <Tx size={15} col={c.ink} style={{ opacity: 0.85 }}>{d.dateLong}</Tx> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 28 }}>{items.map((x) => <Stat key={x.label} label={x.label} value={x.value} size={38} col={c.ink} />)}</View>
      <PrLine d={d} show={show} c={c} />
    </View>
  );
}
function T2({ d, show, c }: ArtProps) {
  return (
    <>
      <View style={abs({ left: 0, right: 0, top: 110, alignItems: 'center', gap: 14 })}>
        <Figure d={d} w={280} />
        {d.muscleLine ? <Tx size={15} col={c.accent} kind="bold" style={SH}>{d.muscleLine}</Tx> : null}
      </View>
      <View style={abs({ left: 28, right: 28, bottom: 80 })}>
        <Brand col={c.accent} />
        {show.name ? <Tx size={38} col={c.ink} kind="disp" fit style={SH}>{d.title}</Tx> : null}
        <Tx size={14} col={c.ink} style={{ opacity: 0.85 }}>{[show.sets ? `${d.sets} sets` : '', show.minutes && d.minutes != null ? `${d.minutes} min` : '', show.date ? d.dateShort : ''].filter(Boolean).join(' · ')}</Tx>
      </View>
    </>
  );
}
function T3({ d, show, c }: ArtProps) {
  const items = statItems(d, show).map((x) => (x.label === 'Minutes' && d.minutes != null ? { label: 'Time', value: durationText(d.minutes) } : x));
  return (
    <View style={abs({ left: 28, right: 28, top: 290, gap: 14 })}>
      <Brand col={c.accent} extra={show.name ? ` · ${d.title.toUpperCase()}` : ''} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{items.map((x) => <Stat key={x.label} label={x.label} value={x.value} size={32} col={c.ink} />)}</View>
      <PrLine d={d} show={show} c={c} />
    </View>
  );
}
function T4({ d, show, c }: ArtProps) {
  const cells: { label: string; value: string }[] = [
    ...(show.sets ? [{ label: 'Sets', value: String(d.sets) }] : []),
    ...(show.kg ? [{ label: 'kg lifted', value: kgText(d.kg) }] : []),
    ...(show.minutes && d.minutes != null ? [{ label: 'Minutes', value: String(d.minutes) }] : []),
    { label: 'Exercises', value: String(d.exercises) },
    { label: 'Records', value: String(d.records) },
    { label: 'Muscles', value: String(d.buckets.filter((b) => b.sets > 0).length) },
  ];
  return (
    <View style={abs({ left: 28, right: 28, top: 240 })}>
      <Brand col={c.accent} />
      <Tx size={32} col={c.ink} kind="disp" fit style={[SH, { marginBottom: 20 }]}>{`${show.name ? d.title : 'Workout'}${show.date ? ` · ${d.dateShort}` : ''}`}</Tx>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 24 }}>
        {cells.map((x) => <View key={x.label} style={{ width: '33.33%' }}><Stat label={x.label} value={x.value} size={28} col={c.ink} /></View>)}
      </View>
    </View>
  );
}
function T5({ d, show, c }: ArtProps) {
  if (!d.pr) return null;
  return (
    <View style={abs({ left: 0, right: 0, top: 190, alignItems: 'center', gap: 8 })}>
      <Svg width={104} height={104} viewBox="0 0 104 104">
        <Circle cx={52} cy={52} r={34} fill={c.accent} />
        <SvgText x={52} y={61} textAnchor="middle" fontFamily={font.display} fontSize={24} fill={DK}>PR</SvgText>
        <G stroke={c.accent} strokeWidth={3} strokeLinecap="round">
          <Path d="M10 52h10M84 52h10M20 22l8 6M84 22l-8 6M20 82l8-6M84 82l-8-6" />
        </G>
      </Svg>
      <Tx size={14} col={c.ink} kind="semi" style={{ letterSpacing: 1, marginTop: 6 }}>NEW PERSONAL RECORD</Tx>
      <Tx size={28} col={c.ink} kind="disp" fit style={[SH, { width: 330, textAlign: 'center' }]}>{d.pr.name}</Tx>
      <Tx size={50} col={c.ink} kind="disp" fit style={[SH, { width: 340, textAlign: 'center' }]}>{d.pr.value}</Tx>
      {show.date ? <Tx size={14} col={c.ink} style={{ opacity: 0.85 }}>{d.dateLong}</Tx> : null}
      <Brand col={c.accent} />
    </View>
  );
}
function T6({ d, show, c }: ArtProps) {
  const items = statItems(d, show);
  return (
    <>
      <Svg style={abs({ left: 0, right: 0, bottom: 0 })} width={390} height={240}>
        <Defs><LinearGradient id="g" x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor="#000" stopOpacity={0.78} /><Stop offset="1" stopColor="#000" stopOpacity={0} /></LinearGradient></Defs>
        <Rect x={0} y={0} width={390} height={240} fill="url(#g)" />
      </Svg>
      <View style={abs({ left: 24, right: 24, bottom: 64 })}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
          <Tx size={22} col={c.ink} kind="disp" style={[SH, { flexShrink: 1 }]}>{show.name ? d.title : 'Workout'}</Tx>
          <Brand col={c.accent} size={11} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{items.map((x) => <Stat key={x.label} label={x.label} value={x.value} size={26} col={c.ink} />)}</View>
        <PrLine d={d} show={show} c={c} style={{ marginTop: 12 }} />
      </View>
    </>
  );
}

// ---- artwork
function A1({ d, show, c }: ArtProps) {
  const n = String(d.sets);
  const fs = Math.min(380, Math.floor(360 / (0.68 * n.length)));
  return (
    <>
      <Svg style={abs({ left: 0, top: 90 })} width={390} height={420}>
        <SvgText x={195} y={330} textAnchor="middle" fontFamily={font.display} fontSize={fs} fill="none" stroke={c.accent} strokeWidth={3}>{n}</SvgText>
      </Svg>
      <View style={abs({ left: 28, top: 470, backgroundColor: c.accent, paddingHorizontal: 18, paddingVertical: 8, transform: [{ rotate: '-3deg' }] })}>
        <Tx size={28} col={DK} kind="disp">SETS DONE</Tx>
      </View>
      <Foot d={{ ...d }} show={{ ...show, sets: false }} c={c} bottom={60} size={26} />
    </>
  );
}
function glowFig(d: CardData, c: Palette, neon = false) {
  return <Figure d={d} w={neon ? 0 : 250} />;
}
function A2({ d, show, c }: ArtProps) {
  return (
    <>
      <Svg style={abs({ left: 0, top: 0 })} width={390} height={693}>
        <Defs><RadialGradient id="r" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFD60A" stopOpacity={0.55} /><Stop offset="0.45" stopColor="#FFD60A" stopOpacity={0.15} /><Stop offset="0.7" stopColor="#FFD60A" stopOpacity={0} /></RadialGradient></Defs>
        <Circle cx={195} cy={250} r={190} fill="url(#r)" />
        {[[10, 150, 70], [40, 200, 90], [20, 260, 60], [300, 170, 80], [320, 230, 60], [280, 290, 90]].map(([x, y, w], i) => <Rect key={i} x={x} y={y} width={w} height={3} rx={1.5} fill={c.accent} opacity={0.55} />)}
      </Svg>
      <View style={abs({ left: 0, right: 0, top: 140, alignItems: 'center' })}>{glowFig(d, c)}</View>
      <View style={abs({ left: 0, right: 0, bottom: 90, alignItems: 'center' })}>
        <Tx size={12} col={c.accent} kind="bold" style={{ letterSpacing: 3 }}>{`${nameOr(d, show, 'WORKOUT').toUpperCase()}${show.name ? ' DAY' : ''}`}</Tx>
        <Tx size={54} col={c.ink} kind="disp" fit style={[SH, { width: 340, textAlign: 'center' }]}>{`${kgText(d.kg)} kg`}</Tx>
        <Tx size={15} col={c.ink} style={{ opacity: 0.85 }}>{[show.sets ? `${d.sets} sets` : '', show.minutes && d.minutes != null ? `${d.minutes} min` : '', `${d.exercises} exercises`].filter(Boolean).join(' · ')}</Tx>
      </View>
    </>
  );
}
function A3({ d, show, c }: ArtProps) {
  const plates: [number, number, string][] = [[46, 200, c.accent], [62, 164, '#fff'], [76, 128, c.accent], [88, 96, '#fff']];
  const items = statItems(d, { ...show, kg: false });
  return (
    <>
      <Svg style={abs({ left: 0, top: 100 })} width={390} height={420}>
        <Rect x={10} y={205} width={370} height={10} rx={5} fill={GREY} />
        {plates.map(([x, h, col], i) => (
          <G key={i}>
            <Rect x={x} y={210 - h / 2} width={10} height={h} rx={4} fill={col} />
            <Rect x={380 - x} y={210 - h / 2} width={10} height={h} rx={4} fill={col} />
          </G>
        ))}
        <Rect x={108} y={196} width={14} height={28} rx={3} fill={GREY} />
        <Rect x={268} y={196} width={14} height={28} rx={3} fill={GREY} />
      </Svg>
      <View style={abs({ left: 0, right: 0, top: 360, alignItems: 'center' })}>
        <Tx size={12} col={c.accent} kind="semi" style={{ letterSpacing: 3 }}>TOTAL LIFTED</Tx>
        <Tx size={76} col={c.ink} kind="disp" fit style={[SH, { width: 340, textAlign: 'center' }]}>{kgText(d.kg)}</Tx>
        <Tx size={26} col={c.accent} kind="disp">kilograms</Tx>
      </View>
      <View style={abs({ left: 28, right: 28, bottom: 70, flexDirection: 'row', justifyContent: 'center', gap: 34 })}>
        {items.map((x) => <Stat key={x.label} label={x.label} value={x.value} size={24} col={c.ink} align="center" />)}
        {show.name ? <Stat label="Workout" value={d.title} size={24} col={c.ink} align="center" /> : null}
      </View>
    </>
  );
}
function A4({ d, show, c }: ArtProps) {
  const items = statItems(d, show);
  return (
    <>
      <Svg style={abs({ left: 0, top: 0 })} width={390} height={693}>
        {Array.from({ length: 10 }, (_, i) => (
          <Ellipse key={i} cx={195} cy={300} rx={40 + i * 22} ry={30 + i * 26} rotation={-18 + i * 3} origin="195, 300" fill="none" stroke={c.accent} strokeWidth={i % 3 ? 2 : 3} opacity={Math.max(0.18, 0.9 - i * 0.09)} />
        ))}
      </Svg>
      <View style={abs({ left: 28, bottom: 84 })}>
        <Brand col={c.accent} sp={3} />
        {show.name ? <Tx size={48} col={c.ink} kind="disp" style={SH}>{d.title}</Tx> : null}
        <View style={{ flexDirection: 'row', gap: 26, marginTop: 12 }}>{items.map((x) => <Stat key={x.label} label={x.label} value={x.value} size={26} col={c.ink} />)}</View>
      </View>
    </>
  );
}
function A5({ d, show, c }: ArtProps) {
  // One path for every dot: hundreds of separate circles made this template slow.
  let dots = '';
  for (let gy = 0; gy < 32; gy++) {
    for (let gx = 0; gx < 18; gx++) {
      const x = gx * 22 + 11;
      const y = gy * 22 + 11;
      const r = Math.max(0, Math.min(10, 11 - Math.hypot(x - 195, y - 250) / 22));
      if (r > 0.8) dots += `M${(x - r).toFixed(1)} ${y}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`;
    }
  }
  const items = statItems(d, show);
  return (
    <>
      <Svg style={abs({ left: 0, top: 0 })} width={390} height={693}><Path d={dots} fill={c.ink} /></Svg>
      <View style={abs({ left: 24, right: 24, bottom: 70 })}>
        <Brand col={c.ink} sp={3} />
        <Tx size={72} col={c.ink} kind="disp" fit>{nameOr(d, show, 'WORKOUT').toUpperCase()}</Tx>
        <View style={{ flexDirection: 'row', gap: 26, marginTop: 12 }}>{items.map((x) => <Stat key={x.label} label={x.label} value={x.value} size={28} col={c.ink} shadow={false} />)}</View>
      </View>
    </>
  );
}
function A6({ d, show, c }: ArtProps) {
  const ring = (r: number, p: number, col: string) => {
    const C = 2 * Math.PI * r;
    return (
      <G key={r}>
        <Circle cx={195} cy={260} r={r} fill="none" stroke="#fff" strokeOpacity={0.12} strokeWidth={22} />
        <Circle cx={195} cy={260} r={r} fill="none" stroke={col} strokeWidth={22} strokeLinecap="round" strokeDasharray={`${C * p} ${C}`} rotation={-90} origin="195, 260" />
      </G>
    );
  };
  const rows: [string, string, string][] = [
    ...(show.sets ? [[c.accent, 'Sets', String(d.sets)] as [string, string, string]] : []),
    ...(show.kg ? [['#FFFFFF', 'kg lifted', kgText(d.kg)] as [string, string, string]] : []),
    ...(show.minutes && d.minutes != null ? [[GREY, 'Minutes', String(d.minutes)] as [string, string, string]] : []),
  ];
  return (
    <>
      <Svg style={abs({ left: 0, top: 0 })} width={390} height={693}>{ring(130, 0.9, c.accent)}{ring(100, 0.75, '#FFFFFF')}{ring(70, 0.6, GREY)}</Svg>
      <View style={abs({ left: 0, right: 0, top: 232, alignItems: 'center' })}>
        {show.name ? <Tx size={30} col={c.ink} kind="disp" fit style={[SH, { width: 120, textAlign: 'center' }]}>{d.title}</Tx> : null}
        {show.date ? <Tx size={12} col={c.ink} style={{ opacity: 0.8 }}>{d.dateShort}</Tx> : null}
      </View>
      <View style={abs({ left: 60, right: 40, top: 450, gap: 14 })}>
        {rows.map(([col, l, v]) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: col }} />
            <Tx size={14} col={c.ink} kind="semi" style={{ width: 90 }}>{l}</Tx>
            <Tx size={22} col={c.ink} kind="disp" style={SH}>{v}</Tx>
          </View>
        ))}
      </View>
    </>
  );
}
function A7({ d, show, c }: ArtProps) {
  const s = { fill: 'none', strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const body = (sw: number, op: number) => (
    <G stroke={c.accent} strokeWidth={sw} opacity={op} {...s}>
      <Circle cx={100} cy={30} r={20} />
      <Path d="M60 62 Q100 48 140 62 L134 140 Q100 150 66 140Z" />
      <Rect x={26} y={64} width={26} height={130} rx={13} />
      <Rect x={148} y={64} width={26} height={130} rx={13} />
      <Rect x={62} y={150} width={34} height={200} rx={16} />
      <Rect x={104} y={150} width={34} height={200} rx={16} />
    </G>
  );
  return (
    <>
      <Svg style={abs({ left: 95, top: 90 })} width={200} height={370} viewBox="0 0 200 370">{body(12, 0.18)}{body(7, 0.3)}{body(3, 1)}</Svg>
      <View style={abs({ left: 0, right: 0, top: 480, alignItems: 'center' })}>
        <Tx size={40} col={c.accent} kind="disp" fit style={{ width: 300, textAlign: 'center' }}>{nameOr(d, show, 'WORKOUT').toUpperCase()}</Tx>
      </View>
      <Foot d={d} show={show} c={c} />
    </>
  );
}
function A8({ d, show, c }: ArtProps) {
  const rays = Array.from({ length: 18 }, (_, i) => {
    const a = i * 20;
    const p = (deg: number) => `${195 + 500 * Math.cos((deg * Math.PI) / 180)} ${260 + 500 * Math.sin((deg * Math.PI) / 180)}`;
    return <Path key={i} d={`M195 260 L${p(a - 4)} L${p(a + 4)}Z`} fill={c.accent} opacity={0.16} />;
  });
  return (
    <>
      <Svg style={abs({ left: 0, top: 0 })} width={390} height={693}>{rays}</Svg>
      <View style={abs({ left: 0, right: 0, top: 170, alignItems: 'center' })}>
        <Tx size={130} col={c.accent} kind="disp" style={SH}>{String(d.minutes ?? d.sets)}</Tx>
        <Tx size={30} col={c.ink} kind="disp">{d.minutes != null ? 'MINUTES' : 'SETS'}</Tx>
        <Tx size={15} col={c.ink} style={{ opacity: 0.85, marginTop: 6 }}>{[show.name ? d.title : '', show.date ? d.dateShort : ''].filter(Boolean).join(' · ')}</Tx>
      </View>
      <Foot d={d} show={show} c={c} />
    </>
  );
}
function A9({ d, show, c }: ArtProps) {
  const txt = ` ${nameOr(d, show, 'WORKOUT').toUpperCase()} COMPLETE ·`.repeat(6);
  const stripes = Array.from({ length: 16 }, (_, i) => <Polygon key={i} points={`${i * 44},0 ${i * 44 + 22},0 ${i * 44 + 22 - 20},74 ${i * 44 - 20},74`} fill={c.accent} />);
  return (
    <>
      <View style={abs({ left: -40, top: 230, width: 480, height: 74, backgroundColor: DK, overflow: 'hidden', transform: [{ rotate: '-8deg' }] })}>
        <Svg width={480} height={74}>{stripes}</Svg>
      </View>
      <View style={abs({ left: -40, top: 300, width: 480, height: 56, backgroundColor: c.accent, overflow: 'hidden', justifyContent: 'center', transform: [{ rotate: '-8deg' }] })}>
        <Tx size={22} col={DK} kind="disp" style={{ width: 2000 }} lines={1}>{txt}</Tx>
      </View>
      <Foot d={d} show={show} c={c} />
    </>
  );
}
function A10({ d, show, c }: ArtProps) {
  return (
    <>
      <Svg style={abs({ left: 0, top: 150 })} width={390} height={260}>
        <Polyline points="0,130 70,130 95,130 110,50 135,210 160,90 180,130 250,130 270,130 285,100 300,160 315,130 390,130" fill="none" stroke={c.accent} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      </Svg>
      <View style={abs({ left: 0, right: 0, top: 430, alignItems: 'center' })}>
        <Tx size={12} col={c.accent} kind="bold" style={{ letterSpacing: 3 }}>{[show.name ? d.title.toUpperCase() : '', show.minutes && d.minutes != null ? `${d.minutes} MIN` : ''].filter(Boolean).join(' · ') || 'WORKOUT'}</Tx>
        <Tx size={64} col={c.ink} kind="disp" fit style={[SH, { width: 330, textAlign: 'center' }]}>{`${d.sets} sets`}</Tx>
      </View>
      {show.kg ? <View style={abs({ left: 28, right: 28, bottom: 70 })}><Stat label="kg lifted" value={kgText(d.kg)} size={32} col={c.ink} /></View> : null}
    </>
  );
}
function A11({ d, show, c }: ArtProps) {
  const short: Record<string, string> = { Shoulders: 'Shld' };
  const max = Math.max(1, ...d.buckets.map((b) => b.sets));
  return (
    <>
      <View style={abs({ left: 28, right: 28, top: 100, height: 340, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' })}>
        {d.buckets.map((b) => {
          const hot = b.sets === max && b.sets > 0;
          return (
            <View key={b.name} style={{ width: 46, alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
              <Tx size={16} col={c.ink} kind="disp">{String(b.sets)}</Tx>
              <View style={{ width: 46, height: 8 + (b.sets / max) * 250, backgroundColor: hot ? c.accent : c.ink, opacity: hot ? 1 : 0.55, borderTopLeftRadius: 6, borderTopRightRadius: 6 }} />
              <Tx size={11} col={c.ink} kind="semi" style={{ opacity: 0.85 }}>{short[b.name] ?? b.name}</Tx>
            </View>
          );
        })}
      </View>
      <View style={abs({ left: 28, bottom: 80 })}>
        <Tx size={12} col={c.accent} kind="bold" style={{ letterSpacing: 3 }}>SETS BY MUSCLE</Tx>
        <Tx size={40} col={c.ink} kind="disp" style={SH}>{show.name ? d.title : 'Workout'}</Tx>
      </View>
    </>
  );
}
function A12({ d, show, c }: ArtProps) {
  let grid = '';
  for (let x = 0; x <= 390; x += 30) grid += `M${x} 0V693`;
  for (let y = 0; y <= 693; y += 30) grid += `M0 ${y}H390`;
  const lines = <Path d={grid} />;
  return (
    <>
      <Svg style={abs({ left: 0, top: 0 })} width={390} height={693} stroke={c.accent} strokeOpacity={0.18}>{lines}</Svg>
      <Svg style={abs({ left: 40, top: 150 })} width={310} height={240} fill="none" stroke={c.accent} strokeWidth={2}>
        <Rect x={20} y={40} width={270} height={150} />
        <Line x1={20} y1={215} x2={290} y2={215} /><Line x1={20} y1={205} x2={20} y2={225} /><Line x1={290} y1={205} x2={290} y2={225} /><Line x1={0} y1={40} x2={0} y2={190} />
      </Svg>
      <View style={abs({ left: 60, top: 196 })}>
        <Tx size={12} col={c.accent} kind="semi" style={{ letterSpacing: 2 }}>TOTAL LIFTED</Tx>
        <Tx size={58} col={c.ink} kind="disp" fit style={[SH, { width: 260 }]}>{`${kgText(d.kg)} kg`}</Tx>
        <Tx size={14} col={c.ink} style={{ opacity: 0.85 }}>{[show.sets ? `${d.sets} sets` : '', show.minutes && d.minutes != null ? `${d.minutes} min` : ''].filter(Boolean).join(' · ')}</Tx>
      </View>
      <View style={abs({ left: 28, bottom: 70 })}>
        <Tx size={12} col={c.accent} kind="semi" style={{ letterSpacing: 2 }}>{`SHEET 1${show.name ? ` · ${d.title.toUpperCase()}` : ''}${show.date ? ` · ${d.dateShort.toUpperCase()}` : ''}`}</Tx>
      </View>
    </>
  );
}
function A13({ d, show, c }: ArtProps) {
  const label = `WORKOUT DONE · ${show.name ? `${d.title.toUpperCase()} · ` : ''}${show.date ? `${d.dateShort.toUpperCase()} · ` : ''}`;
  return (
    <>
      <View style={abs({ left: 30, top: 130, transform: [{ rotate: '-12deg' }] })}>
        <Svg width={330} height={330} viewBox="0 0 330 330">
          <Defs><Path id="ring" d="M165,165 m-120,0 a120,120 0 1,1 240,0 a120,120 0 1,1 -240,0" /></Defs>
          <Circle cx={165} cy={165} r={150} fill="none" stroke={c.accent} strokeWidth={6} />
          <Circle cx={165} cy={165} r={86} fill="none" stroke={c.accent} strokeWidth={3} />
          <SvgText fontFamily={font.display} fontSize={22} letterSpacing={4} fill={c.accent}><TextPath href="#ring">{label}</TextPath></SvgText>
          <SvgText x={165} y={184} textAnchor="middle" fontFamily={font.display} fontSize={56} fill={c.accent}>{String(d.sets)}</SvgText>
          <SvgText x={165} y={208} textAnchor="middle" fontFamily={font.bold} fontSize={14} letterSpacing={3} fill={c.accent}>SETS</SvgText>
        </Svg>
      </View>
      <Foot d={{ ...d }} show={{ ...show, sets: false }} c={c} />
    </>
  );
}
function A14({ d, show, c }: ArtProps) {
  const tile = (ch: string, i: number) => (
    <View key={i} style={{ width: 52, height: 84, borderRadius: 8, backgroundColor: '#151518', borderWidth: 1, borderColor: '#333', alignItems: 'center', justifyContent: 'center' }}>
      <Tx size={50} col={c.accent} kind="disp" style={{ lineHeight: 60 }}>{ch}</Tx>
      <View style={abs({ left: 0, right: 0, top: 41, height: 2, backgroundColor: '#000' })} />
    </View>
  );
  const row = (label: string, v: string) => (
    <View key={label} style={{ alignItems: 'center', gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>{v.split('').map(tile)}</View>
      <Tx size={12} col={c.ink} kind="bold" style={[{ letterSpacing: 3 }, SH]}>{label}</Tx>
    </View>
  );
  return (
    <>
      <View style={abs({ left: 0, right: 0, top: 130, alignItems: 'center', gap: 30 })}>
        {show.sets ? row('SETS', String(d.sets)) : null}
        {show.kg ? row('KILOS', String(d.kg)) : null}
        {show.minutes && d.minutes != null ? row('MINUTES', String(d.minutes)) : null}
      </View>
      <View style={abs({ left: 0, right: 0, bottom: 70, alignItems: 'center' })}>
        <Tx size={20} col={c.accent} kind="disp" style={SH}>{[show.name ? d.title.toUpperCase() : '', show.date ? d.dateShort.toUpperCase() : ''].filter(Boolean).join(' · ') || 'IRRITATOR'}</Tx>
      </View>
    </>
  );
}
function A15({ d, show, c }: ArtProps) {
  return (
    <>
      <Svg style={abs({ left: 0, top: 140 })} width={390} height={380}>
        <Circle cx={270} cy={90} r={46} fill={c.accent} />
        <Path d="M0 380 L0 250 L90 130 L150 210 L230 90 L330 240 L390 190 L390 380Z" fill="#fff" fillOpacity={0.14} />
        <Path d="M0 380 L0 300 L70 230 L130 290 L210 180 L300 300 L390 250 L390 380Z" fill="#fff" fillOpacity={0.28} />
        <Path d="M0 380 L0 340 L90 300 L170 340 L260 280 L390 350 L390 380Z" fill={DK} />
      </Svg>
      <View style={abs({ left: 0, right: 0, top: 480, alignItems: 'center' })}>
        <Tx size={12} col={c.accent} kind="bold" style={{ letterSpacing: 3 }}>MOVED</Tx>
        <Tx size={58} col={c.ink} kind="disp" fit style={[SH, { width: 340, textAlign: 'center' }]}>{`${kgText(d.kg)} kg`}</Tx>
        <Tx size={15} col={c.ink} style={{ opacity: 0.85 }}>{[show.sets ? `${d.sets} sets` : '', show.minutes && d.minutes != null ? `${d.minutes} min` : '', show.name ? d.title : ''].filter(Boolean).join(' · ')}</Tx>
      </View>
    </>
  );
}
function A16({ d, show, c }: ArtProps) {
  const rows: [string, string][] = [
    ...(show.sets ? [['SETS', String(d.sets)] as [string, string]] : []),
    ...(show.kg ? [['KG LIFTED', kgText(d.kg)] as [string, string]] : []),
    ...(show.minutes && d.minutes != null ? [['MINUTES', String(d.minutes)] as [string, string]] : []),
    ...(show.date ? [['DATE', d.dateShort.toUpperCase()] as [string, string]] : []),
  ];
  const bars = [0, 6, 11, 19, 24, 30, 40, 45, 51, 60, 65, 72, 77, 87, 93, 98, 106, 112, 117, 124, 133, 138, 144, 152, 157, 164, 169, 178, 184, 189, 198, 204, 210];
  return (
    <View style={abs({ left: 55, top: 80, width: 280, height: 520, backgroundColor: '#F4F1E8', borderRadius: 14, elevation: 6 })}>
      <View style={{ paddingHorizontal: 24, paddingTop: 26 }}>
        <Tx size={11} col={DK} kind="bold" style={{ letterSpacing: 3 }}>IRRITATOR</Tx>
        <Tx size={40} col={DK} kind="disp" style={{ marginTop: 6 }}>ADMIT ONE</Tx>
        {show.name ? <View style={{ alignSelf: 'flex-start', backgroundColor: c.accent === '#FFFFFF' ? '#FFD60A' : c.accent, paddingHorizontal: 10, marginTop: 6 }}><Tx size={24} col={DK} kind="disp">{`${d.title.toUpperCase()}`}</Tx></View> : null}
      </View>
      <View style={{ borderTopWidth: 3, borderStyle: 'dashed', borderColor: DK, marginTop: 22 }} />
      <View style={{ paddingHorizontal: 24, paddingTop: 18, gap: 12 }}>
        {rows.map(([l, v]) => (
          <View key={l} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', borderBottomWidth: 1, borderColor: '#CFC9B8', paddingBottom: 6 }}>
            <Tx size={12} col={DK} kind="semi" style={{ letterSpacing: 2 }}>{l}</Tx>
            <Tx size={26} col={DK} kind="disp">{v}</Tx>
          </View>
        ))}
      </View>
      <Svg style={abs({ left: 35, bottom: 22 })} width={212} height={46}>{bars.map((x, i) => <Rect key={x} x={x} y={0} width={[3, 2, 5, 2, 3, 6][i % 6]} height={46} fill={DK} />)}</Svg>
    </View>
  );
}
function A17({ d, show, c }: ArtProps) {
  const word = nameOr(d, show, 'LIFT').toUpperCase();
  return (
    <>
      <View style={abs({ left: 24, top: 120 })}>
        <Tx size={words(word)} col={c.accent} kind="disp" style={[SH, { lineHeight: words(word) * 1.0, width: 342 }]} fit>{word}</Tx>
        <Svg width={342} height={110} viewBox="0 0 342 110"><SvgText x={0} y={100} fontFamily={font.display} fontSize={104} fill="none" stroke={c.ink} strokeWidth={2.5}>DAY</SvgText></Svg>
        <View style={{ alignSelf: 'flex-start', backgroundColor: c.ink === '#0A0A0B' ? c.accent : '#FFFFFF', paddingHorizontal: 12 }}><Tx size={96} col={DK} kind="disp" style={{ lineHeight: 104 }}>DONE</Tx></View>
      </View>
      <Foot d={d} show={show} c={c} bottom={60} />
    </>
  );
}
const words = (w: string) => (w.length <= 4 ? 104 : w.length <= 6 ? 84 : 64);
function A18({ d, show, c }: ArtProps) {
  const r = 64;
  const dx = r * Math.sqrt(3);
  const hex = (cx: number, cy: number, fill: string, big?: string, sub?: string, tc = '#fff') => {
    const pts = Array.from({ length: 6 }, (_, i) => `${cx + r * Math.cos(((60 * i - 30) * Math.PI) / 180)},${cy + r * Math.sin(((60 * i - 30) * Math.PI) / 180)}`).join(' ');
    return (
      <G key={`${cx}-${cy}`}>
        <Polygon points={pts} fill={fill} stroke={c.accent} strokeWidth={2} strokeOpacity={0.5} />
        {big ? <SvgText x={cx} y={cy + 6} textAnchor="middle" fontFamily={font.display} fontSize={big.length > 3 ? 24 : 30} fill={tc}>{big}</SvgText> : null}
        {sub ? <SvgText x={cx} y={cy + 28} textAnchor="middle" fontFamily={font.semibold} fontSize={11} fill={tc} opacity={0.85}>{sub}</SvgText> : null}
      </G>
    );
  };
  const hot = c.accent === '#FFFFFF' ? '#FFD60A' : c.accent;
  const dark = '#1C1C20';
  return (
    <Svg style={abs({ left: 0, top: 0 })} width={390} height={693}>
      {hex(195 - dx / 2, 200, hot, show.sets ? String(d.sets) : '', 'SETS', DK)}
      {hex(195 + dx / 2, 200, dark, show.kg ? kgText(d.kg) : '', 'KG')}
      {hex(195 - dx, 310, dark, show.minutes && d.minutes != null ? String(d.minutes) : '', 'MIN')}
      {hex(195, 310, dark)}
      {hex(195 + dx, 310, dark)}
      {hex(195 - dx / 2, 420, dark)}
      {hex(195 + dx / 2, 420, hot, show.name ? d.title : '', show.date ? d.dateShort.toUpperCase() : '', DK)}
    </Svg>
  );
}
function A19({ d, show, c }: ArtProps) {
  return (
    <>
      <Svg style={abs({ left: 0, top: 0 })} width={390} height={693}>
        {[150, 122, 94, 66, 38, 10].map((r, i) => <Circle key={r} cx={195} cy={250} r={r} fill="none" stroke={i % 2 === 0 ? c.accent : '#fff'} strokeOpacity={i % 2 === 0 ? 0.9 : 0.25} strokeWidth={i % 2 === 0 ? 3 : 2} />)}
        <Circle cx={195} cy={250} r={14} fill={c.accent} />
      </Svg>
      <View style={abs({ left: 0, right: 0, top: 450, alignItems: 'center' })}>
        <Tx size={12} col={c.accent} kind="bold" style={{ letterSpacing: 3 }}>ON TARGET</Tx>
        <Tx size={50} col={c.ink} kind="disp" style={SH}>{`${d.sets} / ${d.sets}`}</Tx>
        <Tx size={15} col={c.ink} style={{ opacity: 0.85 }}>{['sets done', show.name ? d.title : '', show.minutes && d.minutes != null ? `${d.minutes} min` : ''].filter(Boolean).join(' · ')}</Tx>
      </View>
    </>
  );
}
function A20({ d, show, c }: ArtProps) {
  let dots = '';
  for (let x = 8; x < 390; x += 16) for (let y = 8; y < 694; y += 16) dots += `M${x - 2} ${y}a2 2 0 1 0 4 0a2 2 0 1 0 -4 0`;
  const mono = { fontFamily: 'monospace', fontWeight: '700' as const, textShadowColor: 'rgba(255,214,10,0.7)', textShadowRadius: 12 };
  const line = (t: string) => <Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={1} style={[mono, { fontSize: 60, lineHeight: 70, color: c.ink, width: 342 }]}>{t}</Text>;
  return (
    <>
      <Svg style={abs({ left: 0, top: 0 })} width={390} height={693}><Path d={dots} fill={c.ink} fillOpacity={0.1} /></Svg>
      <View style={abs({ left: 24, right: 24, top: 170 })}>
        <Text allowFontScaling={false} style={[mono, { fontSize: 16, letterSpacing: 3, color: c.ink, opacity: 0.8 }]}>{`IRRITATOR${show.name ? ` // ${d.title.toUpperCase()}` : ''}`}</Text>
        {show.sets ? line(`${d.sets} SETS`) : null}
        {show.kg ? line(`${d.kg} KG`) : null}
        {show.minutes && d.minutes != null ? line(`${d.minutes} MIN`) : null}
        {show.date ? <Text allowFontScaling={false} style={[mono, { fontSize: 16, letterSpacing: 3, color: c.ink, opacity: 0.8, marginTop: 10 }]}>{`${d.dateShort.toUpperCase()} · COMPLETE`}</Text> : null}
      </View>
    </>
  );
}
function A21({ d, show, c }: ArtProps) {
  const items = statItems(d, show);
  return (
    <>
      <Svg style={abs({ left: 70, top: 70 })} width={250} height={400} viewBox="0 0 250 400"><Path d="M150 0 L20 220 L110 220 L80 400 L230 160 L135 160Z" fill={c.accent} /></Svg>
      <View style={abs({ left: 28, right: 28, bottom: 70 })}>
        <Tx size={40} col={c.ink} kind="disp" fit style={SH}>POWER DAY</Tx>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          {items.map((x) => (
            <View key={x.label} style={{ backgroundColor: '#222226', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 }}>
              <Tx size={22} col="#FFFFFF" kind="disp">{x.value}</Tx>
              <Tx size={11} col="#A3A3AB" kind="semi" style={{ letterSpacing: 1 }}>{x.label.toUpperCase()}</Tx>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

const ART: Record<string, (p: ArtProps) => ReactNode> = { T1, T2, T3, T4, T5, T6, A1, A2, A3, A4, A5, A6, A7, A8, A9, A10, A11, A12, A13, A14, A15, A16, A17, A18, A19, A20, A21 };

/** Draws one template on the 390 x 693 grid. */
export function Art({ id, ...p }: ArtProps & { id: string }) {
  const Comp = ART[id];
  return Comp ? <>{Comp(p)}</> : null;
}
