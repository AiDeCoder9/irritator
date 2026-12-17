// Share your workout: pick a photo, swipe through styles like filters, adjust, and send a picture.
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, BackHandler, Easing, Image, PanResponder, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';

import { RecordsArt } from './recordsArt';
import { recordsFileName, recordTemplatesFor, type RecordsData } from './recordsCardCore';
import { Art } from './shareArt';
import {
  cardData, fileName, FRAME_W, palette, placeDy, SHAPES, SHOW_ALL, SIZE_SCALE, templatesFor,
  type Ink, type Place, type Shape, type Show, type Size, type TemplateDef,
} from './shareCardCore';
import { color, font } from './theme';
import { T, topInset } from './ui';
import type { Session } from './workoutCore';

const GRID_H = SHAPES['9:16'].h;
const CHECK = '#26262B';
const BELOW = 216;

function Pill({ label, on, onPress, flex }: { label: string; on: boolean; onPress: () => void; flex?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => ({ flex: flex ? 1 : undefined, height: 44, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.yellow : color.surface2, transform: [{ scale: pressed ? 0.97 : 1 }] })}
    >
      <Text allowFontScaling={false} style={{ fontFamily: font.semibold, fontSize: 14, color: on ? color.ink : color.text }}>{label}</Text>
    </Pressable>
  );
}

/** A small flat icon for the preview row: cheap to draw, unlike the real template. */
const KIND: Record<string, string> = {
  T1: 'lines', T2: 'fig', T3: 'row', T4: 'grid', T5: 'medal', T6: 'lines',
  A1: 'num', A2: 'fig', A3: 'plates', A4: 'rings', A5: 'dots', A6: 'rings', A7: 'fig', A8: 'num', A9: 'lines', A10: 'pulse', A11: 'bars',
  A12: 'grid', A13: 'medal', A14: 'num', A15: 'peaks', A16: 'lines', A17: 'type', A18: 'dots', A19: 'rings', A20: 'dots', A21: 'bolt',
  R1: 'lines', R2: 'medal', R3: 'plates', R4: 'num',
};
function Glyph({ id, size = 28 }: { id: string; size?: number }) {
  const k = KIND[id] ?? 'lines';
  const p = { fill: 'none', stroke: color.yellow, strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      {k === 'lines' ? <Path d="M8 14h24M8 22h24M8 30h14" {...p} /> : null}
      {k === 'row' ? <Path d="M6 20h6M17 20h6M28 20h6" {...p} /> : null}
      {k === 'grid' ? <Path d="M8 10h8M24 10h8M8 20h8M24 20h8M8 30h8M24 30h8" {...p} /> : null}
      {k === 'fig' ? <Path d="M20 5a4 4 0 100 8 4 4 0 000-8zM12 18h16l-2 10h-12zM16 28v8M24 28v8" {...p} /> : null}
      {k === 'medal' ? <><Circle cx={20} cy={20} r={11} {...p} /><Path d="M15 22l4 4 7-9" {...p} /></> : null}
      {k === 'rings' ? <><Circle cx={20} cy={20} r={14} {...p} /><Circle cx={20} cy={20} r={8} {...p} /></> : null}
      {k === 'num' ? <Path d="M9 14l4-3v18M21 14c0-5 10-5 10 0 0 6-10 8-10 15h10" {...p} /> : null}
      {k === 'plates' ? <Path d="M4 20h32M10 11v18M15 8v24M25 8v24M30 11v18" {...p} /> : null}
      {k === 'dots' ? <Path d="M10 10h.1M20 10h.1M30 10h.1M10 20h.1M20 20h.1M30 20h.1M10 30h.1M20 30h.1M30 30h.1" {...p} strokeWidth={5} /> : null}
      {k === 'pulse' ? <Path d="M3 22h10l3-10 5 20 4-14 3 4h11" {...p} /> : null}
      {k === 'bars' ? <Path d="M9 32V22M16 32V12M23 32V18M30 32V8" {...p} strokeWidth={4} /> : null}
      {k === 'peaks' ? <Path d="M3 32l10-16 6 8 6-12 12 20z" {...p} /> : null}
      {k === 'type' ? <Path d="M6 30l8-20 8 20M9 24h10M26 30V16M26 22c0-4 8-4 8 0v8" {...p} /> : null}
      {k === 'bolt' ? <Path d="M23 4L9 23h9l-3 13 16-21h-9z" {...p} /> : null}
    </Svg>
  );
}

/** One card: the photo or nothing behind, the style on top. Also what gets exported. */
function Card({ t, photo, dark, shape, size, dy, width, cardRef, children }: {
  t: TemplateDef; photo: string | null; dark: number; shape: Shape; size: Size; dy: number; width: number;
  cardRef?: React.RefObject<ComponentRef<typeof View> | null>; children: ReactNode;
}) {
  const h = (width * SHAPES[shape].h) / FRAME_W;
  const k = (width / FRAME_W) * (SHAPES[shape].h / GRID_H);
  return (
    <View ref={cardRef} collapsable={false} style={{ width, height: h, overflow: 'hidden', backgroundColor: !photo && t.solid ? t.solid : undefined }}>
      {photo ? <Image source={{ uri: photo }} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width, height: h }} /> : null}
      {photo && dark > 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height: h, backgroundColor: `rgba(0,0,0,${dark})` }} /> : null}
      <View pointerEvents="none" style={{ position: 'absolute', width: FRAME_W, height: GRID_H, left: (width - FRAME_W) / 2, top: (h - GRID_H) / 2, transform: [{ scale: k }] }}>
        <View style={{ position: 'absolute', left: 0, top: 0, width: FRAME_W, height: GRID_H, transformOrigin: `50% ${t.cy}px`, transform: [{ translateY: dy }, { scale: SIZE_SCALE[size] }] }}>
          {children}
        </View>
      </View>
    </View>
  );
}

const DARKS: [number, string][] = [[0, 'None'], [0.2, 'Light'], [0.35, 'Medium'], [0.55, 'Strong']];

/** The share screen: pick a photo, then swipe styles. Give it a finished workout, or the lift records (which must hold at least one). */
export function ShareScreen({ s, records, onClose }: { s?: Session; records?: RecordsData; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const d = useMemo(() => (s ? cardData(s) : null), [s]);
  const list = useMemo<TemplateDef[]>(
    () => (records ? recordTemplatesFor(records).map((r) => ({ ...r, group: 'art' as const })) : d ? [...templatesFor(d, 'stats'), ...templatesFor(d, 'art')] : []),
    [d, records],
  );
  const firstArt = records ? -1 : list.findIndex((t) => t.group === 'art');
  const [step, setStep] = useState<'pick' | 'swipe'>('pick');
  const [idx, setIdx] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [show, setShow] = useState<Show>(SHOW_ALL);
  const [inkPick, setInkPick] = useState<Ink | null>(null);
  const [dark, setDark] = useState(0.35);
  const [shape, setShape] = useState<Shape>('9:16');
  const [size, setSize] = useState<Size>('M');
  const [place, setPlace] = useState<Place | null>(null);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const t = list[Math.min(idx, list.length - 1)];
  const ink = inkPick ?? t.defInk ?? 'white';
  const dy = place ? placeDy(t, place) : 0;

  // Sheet slides up in 220 ms and closes in 160 ms.
  const slide = useRef(new Animated.Value(1)).current;
  const [sheetShown, setSheetShown] = useState(false);
  useEffect(() => {
    if (sheet) {
      setSheetShown(true);
      Animated.timing(slide, { toValue: 0, duration: 220, easing: Easing.bezier(0.23, 1, 0.32, 1), useNativeDriver: true }).start();
    } else {
      Animated.timing(slide, { toValue: 1, duration: 160, easing: Easing.bezier(0.23, 1, 0.32, 1), useNativeDriver: true }).start(() => setSheetShown(false));
    }
  }, [sheet, slide]);

  // Back: sheet, then styles to photo, then close. Registered after the app's own handler, so it runs first.
  const backRef = useRef<() => void>(() => {});
  backRef.current = () => (sheet ? setSheet(false) : step === 'swipe' ? setStep('pick') : onClose());
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (backRef.current(), true));
    return () => sub.remove();
  }, []);

  const go = (i: number) => { setIdx(Math.max(0, Math.min(list.length - 1, i))); setMsg(''); };
  const live = useRef({ idx, go });
  live.current = { idx, go };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -40 || g.vx < -0.5) live.current.go(live.current.idx + 1);
          else if (g.dx > 40 || g.vx > 0.5) live.current.go(live.current.idx - 1);
        },
      }),
    [],
  );

  const choose = async (from: 'library' | 'camera') => {
    setMsg('');
    try {
      if (from === 'camera') {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) return setMsg('Camera access is off. Allow it in your phone settings, or choose a photo instead.');
      }
      const r = from === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
      if (!r.canceled && r.assets[0]) { setPhoto(r.assets[0].uri); setStep('swipe'); }
    } catch {
      setMsg('Could not open your photos. Try again.');
    }
  };

  const send = async () => {
    if (busy) return;
    setBusy(true);
    setMsg('');
    try {
      const [w, h] = SHAPES[shape].px;
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile', width: w, height: h, sizeUnit: 'px', fileName: (s ? fileName(s) : recordsFileName(Date.now())).replace('.png', '') });
      if (!(await Sharing.isAvailableAsync())) return setMsg('Sharing is not available on this phone.');
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: records ? 'Share your lift records' : 'Share your workout' });
    } catch {
      setMsg('Could not make the picture. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const root = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0, backgroundColor: color.black };
  const close = (label: string, glyph: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => backRef.current()} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <T size={glyph === '✕' ? 24 : 30} weight="bold">{glyph}</T>
    </Pressable>
  );

  // ---- 1. pick a photo
  if (step === 'pick') {
    return (
      <View style={root}>
        <View style={{ paddingTop: topInset - 12, paddingHorizontal: 8 }}>{close('Close', '✕')}</View>
        <View style={{ paddingHorizontal: 24, paddingTop: 8, gap: 8 }}>
          <T size={30} weight="bold" style={{ fontFamily: font.display, lineHeight: 38 }}>Pick a photo</T>
          <T size={15} tint={color.text2} style={{ lineHeight: 22 }}>Your workout numbers go on top. Swipe to try different styles. The photo stays on this phone.</T>
        </View>
        <View style={{ flex: 1 }} />
        <View style={{ padding: 16, gap: 8, paddingBottom: 24 }}>
          {msg ? <T size={13} tint="#F3E7A0">{msg}</T> : null}
          <Pressable accessibilityRole="button" onPress={() => choose('library')} style={({ pressed }) => ({ height: 60, borderRadius: 18, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Text allowFontScaling={false} style={{ fontFamily: font.bold, fontSize: 18, color: color.ink }}>Choose a photo</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => choose('camera')} style={({ pressed }) => ({ height: 56, borderRadius: 18, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Text allowFontScaling={false} style={{ fontFamily: font.semibold, fontSize: 16, color: color.text }}>Take a photo</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => { setPhoto(null); setStep('swipe'); }} style={{ height: 52, alignItems: 'center', justifyContent: 'center' }}>
            <Text allowFontScaling={false} style={{ fontFamily: font.semibold, fontSize: 15, color: color.text }}>Skip, no photo</Text>
          </Pressable>
          <T size={12} tint={color.text2} style={{ textAlign: 'center' }}>No photo makes a see-through picture you can place over any photo.</T>
        </View>
      </View>
    );
  }

  // ---- 2. swipe styles
  const avail = height - topInset - 56 - BELOW;
  const cardW = Math.min(width - 70, (avail * FRAME_W) / SHAPES[shape].h);
  const cardH = (cardW * SHAPES[shape].h) / FRAME_W;
  const toggle = (k: keyof Show) => setShow((x) => ({ ...x, [k]: !x[k] }));
  const workoutRows: { k: keyof Show; label: string }[] = [
    { k: 'name', label: 'Name' }, { k: 'date', label: 'Date' }, { k: 'sets', label: 'Sets' }, { k: 'kg', label: 'kg lifted' }, { k: 'minutes', label: 'Minutes' },
    ...(d?.pr ? [{ k: 'pr' as const, label: 'Record' }] : []),
  ];
  const rows = records ? [{ k: 'date' as const, label: 'Date' }, { k: 'kg' as const, label: 'One-rep estimate' }] : workoutRows;
  const sizes = [40, 52, 72, 52, 40];
  const ops = [0.45, 0.75, 1, 0.75, 0.45];
  const tab = (label: string, on: boolean, to: number) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => go(to)} style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', backgroundColor: on ? color.yellow : 'transparent' }}>
      <Text allowFontScaling={false} style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 1, color: on ? color.ink : color.text2 }}>{label}</Text>
    </Pressable>
  );
  const arrow = (side: 'left' | 'right', label: string, glyph: string, to: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => go(to)} style={{ position: 'absolute', [side]: 4, top: '40%', width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' }}>
      <T size={26} weight="bold">{glyph}</T>
    </Pressable>
  );
  const sub = `${idx + 1} of ${list.length} · ${records ? 'Lift records' : t.group === 'stats' ? 'Stats' : 'Artwork'}`;
  return (
    <View style={root}>
      <View style={{ paddingTop: topInset - 12, paddingHorizontal: 8, height: topInset + 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {close('Back to photos', '‹')}
        <View style={{ alignItems: 'center' }} accessibilityLiveRegion="polite">
          <T size={17} weight="bold" style={{ fontFamily: font.display, lineHeight: 22 }}>{t.name}</T>
          <T size={12} weight="semibold" tint={color.text2}>{sub}</T>
        </View>
        <Pressable accessibilityRole="button" onPress={() => setSheet(true)} style={({ pressed }) => ({ height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Text allowFontScaling={false} style={{ fontFamily: font.semibold, fontSize: 14, color: color.text }}>Adjust</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1, alignItems: 'center', paddingTop: 8 }}>
        <View {...pan.panHandlers} style={{ width: cardW, height: cardH, borderRadius: 20, overflow: 'hidden', backgroundColor: CHECK }}>
          <Card t={t} photo={photo} dark={dark} shape={shape} size={size} dy={dy} width={cardW} cardRef={cardRef}>
            {records ? <RecordsArt id={t.id} r={records} show={show} c={palette(ink)} /> : d ? <Art id={t.id} d={d} show={show} c={palette(ink)} /> : null}
          </Card>
        </View>
        {arrow('left', 'Previous style', '‹', idx - 1)}
        {arrow('right', 'Next style', '›', idx + 1)}
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: BELOW, alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {firstArt > 0 ? tab('STATS', t.group === 'stats', 0) : null}
          {records ? null : tab('ARTWORK', t.group === 'art', Math.max(0, firstArt))}
        </View>
        <View style={{ height: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
          {[-2, -1, 0, 1, 2].map((o, k) => {
            const i = idx + o;
            const ok = i >= 0 && i < list.length;
            const dd = sizes[k];
            return (
              <Pressable key={o} accessibilityRole="button" accessibilityLabel={ok ? list[i].name : undefined} disabled={!ok || o === 0} onPress={() => go(i)} style={{ width: dd, height: dd, borderRadius: dd / 2, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', opacity: ok ? ops[k] : 0, borderWidth: o === 0 ? 3 : 0, borderColor: '#fff' }}>
                {ok ? <Glyph id={list[i].id} size={o === 0 ? 34 : 26} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={{ alignSelf: 'stretch', paddingHorizontal: 16, paddingTop: 6 }}>
          {msg ? <T size={12} tint="#F3E7A0" style={{ textAlign: 'center', marginBottom: 2 }}>{msg}</T> : null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={send} style={({ pressed }) => ({ height: 56, borderRadius: 16, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Text allowFontScaling={false} style={{ fontFamily: font.bold, fontSize: 16, color: color.ink }}>{busy ? 'Making the picture…' : photo ? 'Share' : 'Share see-through picture'}</Text>
          </Pressable>
        </View>
      </View>
      {sheetShown ? (
        <>
          <Pressable accessibilityLabel="Close adjust" onPress={() => setSheet(false)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' }} />
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: height * 0.8, backgroundColor: '#111114', borderTopLeftRadius: 24, borderTopRightRadius: 24, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [0, 560] }) }] }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12 }}>
              <T size={20} weight="bold" style={{ fontFamily: font.display }}>Adjust</T>
              <Pressable accessibilityRole="button" onPress={() => setSheet(false)} style={{ height: 44, paddingHorizontal: 12, justifyContent: 'center' }}><T size={15} weight="bold" tint={color.yellow}>Done</T></Pressable>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 16, paddingBottom: 28 }}>
              <View style={{ gap: 8 }}>
                <T size={13} weight="semibold" tint={color.text2}>Show on picture</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{rows.map((r) => <Pill key={r.k} label={r.label} on={show[r.k]} onPress={() => toggle(r.k)} />)}</View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <T size={15} weight="semibold">Text colour</T>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  {(['white', 'yellow', 'black'] as const).map((i) => (
                    <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${i} text`} accessibilityState={{ selected: ink === i }} onPress={() => setInkPick(i)} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: i === 'white' ? '#fff' : i === 'yellow' ? color.yellow : '#0A0A0B', borderWidth: ink === i ? 3 : 1, borderColor: ink === i ? color.yellow : '#555' }} />
                  ))}
                </View>
              </View>
              {photo ? (
                <View style={{ gap: 8 }}>
                  <T size={13} weight="semibold" tint={color.text2}>Darken photo</T>
                  <View style={{ flexDirection: 'row', gap: 8 }}>{DARKS.map(([v, l]) => <Pill key={l} flex label={l} on={dark === v} onPress={() => setDark(v)} />)}</View>
                </View>
              ) : null}
              <View style={{ gap: 8 }}>
                <T size={13} weight="semibold" tint={color.text2}>Size</T>
                <View style={{ flexDirection: 'row', gap: 8 }}>{(['S', 'M', 'L'] as const).map((z) => <Pill key={z} flex label={z} on={size === z} onPress={() => setSize(z)} />)}</View>
              </View>
              <View style={{ gap: 8 }}>
                <T size={13} weight="semibold" tint={color.text2}>Position</T>
                <View style={{ flexDirection: 'row', gap: 8 }}>{(['top', 'middle', 'bottom'] as const).map((p) => <Pill key={p} flex label={p[0].toUpperCase() + p.slice(1)} on={place === p} onPress={() => setPlace(place === p ? null : p)} />)}</View>
              </View>
              <View style={{ gap: 8 }}>
                <T size={13} weight="semibold" tint={color.text2}>Shape</T>
                <View style={{ flexDirection: 'row', gap: 8 }}>{(['9:16', '4:5', '1:1'] as const).map((p) => <Pill key={p} flex label={p === '9:16' ? 'Story 9:16' : p === '4:5' ? 'Post 4:5' : 'Square 1:1'} on={shape === p} onPress={() => setShape(p)} />)}</View>
                <T size={12} tint={color.text2}>{`Exports at ${SHAPES[shape].px[0]} × ${SHAPES[shape].px[1]}.`}</T>
              </View>
              {t.solid && photo ? <T size={12} tint="#F3E7A0">This style has its own background, so your photo is hidden here.</T> : null}
            </ScrollView>
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}
