// Share your workout: pick a template, optionally add a photo, move the numbers, and send a picture.
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Image, PanResponder, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useEffect } from 'react';

import { Art } from './shareArt';
import {
  cardData, clampOffset, fileName, FRAME_W, palette, placeDy, SHAPES, SHOW_ALL, SIZE_SCALE, TEMPLATES, templatesFor,
  type Group, type Ink, type Place, type Shape, type Show, type Size, type TemplateDef,
} from './shareCardCore';
import { color, font } from './theme';
import { T, topInset } from './ui';
import type { Session } from './workoutCore';

const GRID_H = SHAPES['9:16'].h;
const PANEL_H = 232;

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

/** One card: the photo or nothing behind, the template on top. Also what gets exported. */
function Card({ t, s, photo, show, ink, dark, shape, size, off, width, cardRef, drag }: {
  t: TemplateDef; s: Session; photo: string | null; show: Show; ink: Ink; dark: number; shape: Shape; size: Size; off: { dx: number; dy: number }; width: number;
  cardRef?: React.RefObject<ComponentRef<typeof View> | null>; drag?: ReturnType<typeof PanResponder.create>['panHandlers'];
}) {
  const d = useMemo(() => cardData(s), [s]);
  const h = (width * SHAPES[shape].h) / FRAME_W;
  const k = (width / FRAME_W) * (SHAPES[shape].h / GRID_H);
  const c = palette(ink);
  return (
    <View
      ref={cardRef}
      collapsable={false}
      style={{ width, height: h, overflow: 'hidden', backgroundColor: !photo && t.solid ? t.solid : undefined }}
      {...(drag ?? {})}
    >
      {photo ? <Image source={{ uri: photo }} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width, height: h }} /> : null}
      {photo && dark > 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height: h, backgroundColor: `rgba(0,0,0,${dark})` }} /> : null}
      <View pointerEvents="none" style={{ position: 'absolute', width: FRAME_W, height: GRID_H, left: (width - FRAME_W) / 2, top: (h - GRID_H) / 2, transform: [{ scale: k }] }}>
        <View style={{ position: 'absolute', left: 0, top: 0, width: FRAME_W, height: GRID_H, transformOrigin: `50% ${t.cy}px`, transform: [{ translateX: off.dx }, { translateY: off.dy }, { scale: SIZE_SCALE[size] }] }}>
          <Art id={t.id} d={d} show={show} c={c} />
        </View>
      </View>
    </View>
  );
}

const CHECK = '#26262B';

/** The share screen: gallery first, then the composer. */
export function ShareScreen({ s, onClose }: { s: Session; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const d = useMemo(() => cardData(s), [s]);
  const [tab, setTab] = useState<Group>('stats');
  const [tpl, setTpl] = useState<TemplateDef | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [show, setShow] = useState<Show>(SHOW_ALL);
  const [ink, setInk] = useState<Ink>('white');
  const [dark, setDark] = useState(0.35);
  const [shape, setShape] = useState<Shape>('9:16');
  const [size, setSize] = useState<Size>('M');
  const [off, setOff] = useState({ dx: 0, dy: 0 });
  const [panel, setPanel] = useState<'photo' | 'stats' | 'look' | 'shape'>('photo');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const cardRef = useRef<ComponentRef<typeof View>>(null);

  // Back: composer to gallery, gallery to the recap. Registered after the app's own handler, so it runs first.
  const backRef = useRef<() => void>(() => {});
  backRef.current = () => (tpl ? setTpl(null) : onClose());
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (backRef.current(), true));
    return () => sub.remove();
  }, []);

  const pick = (t: TemplateDef) => {
    setTpl(t);
    setOff({ dx: 0, dy: 0 });
    setInk(t.defInk ?? 'white');
    setMsg('');
  };

  // Dragging moves the content on the card.
  const live = useRef({ tpl, off, scale: 1 });
  const previewW = Math.min(width - 48, ((height - topInset - 56 - PANEL_H - 24) * FRAME_W) / SHAPES[shape].h);
  live.current = { tpl, off, scale: (previewW / FRAME_W) * (SHAPES[shape].h / GRID_H) };
  const start = useRef({ dx: 0, dy: 0 });
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => { start.current = { ...live.current.off }; },
        onPanResponderMove: (_, g) => {
          const { tpl: t, scale } = live.current;
          if (!t) return;
          setOff(clampOffset(start.current.dx + g.dx / scale, start.current.dy + g.dy / scale, t.cy, GRID_H));
        },
      }),
    [],
  );

  const choose = async (from: 'library' | 'camera') => {
    setMsg('');
    try {
      if (from === 'camera') {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) return setMsg('Camera access is off. You can allow it in your phone settings, or choose a photo instead.');
      }
      const r = from === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
      if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
    } catch {
      setMsg('Could not open your photos. Try again.');
    }
  };

  const send = async () => {
    if (!tpl || busy) return;
    setBusy(true);
    setMsg('');
    try {
      const [w, h] = SHAPES[shape].px;
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile', width: w, height: h, sizeUnit: 'px', fileName: fileName(s).replace('.png', '') });
      if (!(await Sharing.isAvailableAsync())) return setMsg('Sharing is not available on this phone.');
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your workout' });
    } catch {
      setMsg('Could not make the picture. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const bar = (title: string, left: 'close' | 'back', right?: React.ReactNode) => (
    <View style={{ paddingTop: topInset - 12, paddingHorizontal: 8, height: topInset + 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={left === 'close' ? 'Close' : 'Back to templates'} onPress={() => backRef.current()} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <T size={left === 'close' ? 24 : 30} weight="bold">{left === 'close' ? '✕' : '‹'}</T>
      </Pressable>
      <T size={18} weight="bold" style={{ fontFamily: font.display }}>{title}</T>
      <View style={{ minWidth: 48, alignItems: 'flex-end', paddingRight: 8 }}>{right}</View>
    </View>
  );

  // ---- gallery
  if (!tpl) {
    const list = templatesFor(d, tab);
    const tw = (width - 16 * 2 - 12) / 2;
    return (
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: color.black }}>
        {bar('Share your workout', 'close')}
        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 4 }}>
          <Pill flex label="Stats" on={tab === 'stats'} onPress={() => setTab('stats')} />
          <Pill flex label="Artwork" on={tab === 'art'} onPress={() => setTab('art')} />
        </View>
        <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 16, paddingBottom: 40 }}>
          {list.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`${t.name} template`}
              onPress={() => pick(t)}
              style={({ pressed }) => ({ width: tw, borderRadius: 20, overflow: 'hidden', backgroundColor: CHECK, transform: [{ scale: pressed ? 0.97 : 1 }] })}
            >
              <Card t={t} s={s} photo={null} show={SHOW_ALL} ink={t.defInk ?? 'white'} dark={0} shape="9:16" size="M" off={{ dx: 0, dy: 0 }} width={tw} />
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 6, backgroundColor: 'rgba(0,0,0,0.55)' }}>
                <T size={12} weight="semibold" style={{ textAlign: 'center' }}>{t.name}</T>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  }

  // ---- composer
  const toggle = (k: keyof Show) => setShow((x) => ({ ...x, [k]: !x[k] }));
  const place = (p: Place) => setOff((o) => ({ ...o, dy: placeDy(tpl, p), dx: 0 }));
  const rows: { k: keyof Show; label: string; sub?: string }[] = [
    { k: 'name', label: 'Workout name' }, { k: 'date', label: 'Date' }, { k: 'sets', label: 'Sets' }, { k: 'kg', label: 'kg lifted' }, { k: 'minutes', label: 'Minutes' },
    ...(d.pr ? [{ k: 'pr' as const, label: 'Personal record', sub: d.pr.name }] : []),
  ];
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: color.black }}>
      {bar(tpl.name, 'back', (
        <Pressable accessibilityRole="button" accessibilityLabel="Share" disabled={busy} onPress={send} style={({ pressed }) => ({ height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Text allowFontScaling={false} style={{ fontFamily: font.bold, fontSize: 14, color: color.ink }}>{busy ? 'Making…' : 'Share'}</Text>
        </Pressable>
      ))}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: PANEL_H }}>
        <View style={{ borderRadius: 18, overflow: 'hidden', backgroundColor: CHECK }}>
          <Card t={tpl} s={s} photo={photo} show={show} ink={ink} dark={dark} shape={shape} size={size} off={off} width={previewW} cardRef={cardRef} drag={pan.panHandlers} />
        </View>
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: PANEL_H, backgroundColor: '#111114', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 12, paddingHorizontal: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['photo', 'stats', 'look', 'shape'] as const).map((p) => <Pill key={p} flex label={p === 'photo' ? 'Photo' : p === 'stats' ? 'Stats' : p === 'look' ? 'Look' : 'Shape'} on={panel === p} onPress={() => setPanel(p)} />)}
        </View>
        <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
          {panel === 'photo' ? (
            tpl.solid ? <T size={14} tint={color.text2}>This artwork has its own background. Pick another template to use a photo.</T> : (
              <>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <Pill label="Choose photo" on={false} onPress={() => choose('library')} />
                  <Pill label="Take photo" on={false} onPress={() => choose('camera')} />
                  <Pill label="No photo" on={!photo} onPress={() => setPhoto(null)} />
                </View>
                <T size={13} tint={color.text2}>{photo ? 'Drag the numbers to move them.' : 'No photo gives a see-through picture you can place over any photo.'} Your photo stays on this phone.</T>
              </>
            )
          ) : null}
          {panel === 'stats' ? rows.map((r) => (
            <Pressable key={r.k} accessibilityRole="switch" accessibilityState={{ checked: show[r.k] }} onPress={() => toggle(r.k)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T size={15} weight="semibold">{r.label}</T>
                {r.sub ? <T size={12} tint={color.text2}>{r.sub}</T> : null}
              </View>
              <View style={{ width: 52, height: 30, borderRadius: 15, backgroundColor: show[r.k] ? color.yellow : '#3A3A40', justifyContent: 'center' }}>
                <View style={{ position: 'absolute', top: 3, left: show[r.k] ? 25 : 3, width: 24, height: 24, borderRadius: 12, backgroundColor: show[r.k] ? color.ink : '#fff' }} />
              </View>
            </Pressable>
          )) : null}
          {panel === 'look' ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <T size={15} weight="semibold">Text colour</T>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  {(['white', 'yellow', 'black'] as const).map((i) => (
                    <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${i} text`} accessibilityState={{ selected: ink === i }} onPress={() => setInk(i)} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: i === 'white' ? '#fff' : i === 'yellow' ? color.yellow : '#0A0A0B', borderWidth: ink === i ? 3 : 1, borderColor: ink === i ? color.yellow : '#555' }} />
                  ))}
                </View>
              </View>
              {photo ? (
                <View style={{ gap: 6 }}>
                  <T size={15} weight="semibold">Darken photo</T>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {[[0, 'None'], [0.2, 'Light'], [0.35, 'Medium'], [0.55, 'Strong']].map(([v, l]) => <Pill key={l as string} flex label={l as string} on={dark === v} onPress={() => setDark(v as number)} />)}
                  </View>
                </View>
              ) : null}
              <View style={{ gap: 6 }}>
                <T size={15} weight="semibold">Size</T>
                <View style={{ flexDirection: 'row', gap: 8 }}>{(['S', 'M', 'L'] as const).map((z) => <Pill key={z} flex label={z} on={size === z} onPress={() => setSize(z)} />)}</View>
              </View>
              <View style={{ gap: 6 }}>
                <T size={15} weight="semibold">Position</T>
                <View style={{ flexDirection: 'row', gap: 8 }}>{(['top', 'middle', 'bottom'] as const).map((p) => <Pill key={p} flex label={p[0].toUpperCase() + p.slice(1)} on={false} onPress={() => place(p)} />)}</View>
              </View>
            </>
          ) : null}
          {panel === 'shape' ? (
            <>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['9:16', '4:5', '1:1'] as const).map((p) => <Pill key={p} flex label={p === '9:16' ? 'Story 9:16' : p === '4:5' ? 'Post 4:5' : 'Square 1:1'} on={shape === p} onPress={() => setShape(p)} />)}
              </View>
              <T size={13} tint={color.text2}>{`Exports at ${SHAPES[shape].px[0]} × ${SHAPES[shape].px[1]}.`}</T>
            </>
          ) : null}
          {msg ? <T size={13} tint="#F3E7A0">{msg}</T> : null}
        </ScrollView>
      </View>
    </View>
  );
}

export { TEMPLATES };
