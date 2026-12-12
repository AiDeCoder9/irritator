import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { Ring } from './art';
import { Badge } from './challengeArt';
import { ALL, DEFS, daysLeft, inGrace, lineOf, menu, posterStats, stagesOf, timesDone, type Active, type ChallengeId, type Challenges, type Done, type Input, type Kind, type Offer } from './challengeCore';
import { color, font } from './theme';
import { Button, Card, Chevron, LinkButton, T, Titled, Toggle, topInset } from './ui';
import { FillBar } from './viz';

const press = ({ pressed }: { pressed: boolean }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] });
const days = (n: number) => (n === 0 ? 'Last day' : n === 1 ? '1 day left' : `${n} days left`);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: string) => { const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${Number(m[3])} ${MON[Number(m[2]) - 1]}` : d; };
const range = (a: string, b: string) => (a === b ? short(a) : `${short(a)} to ${short(b)}`);
const KIND_WORD: Record<Kind, string> = { DAY: 'Today only', WEEK: 'This week', BLOCK: 'Four weeks', QUEST: 'Twelve weeks' };
const tab = { fontVariant: ['tabular-nums' as const] };

function Mini({ a, now, inp, onPress, label }: { a: Active; now: number; inp: Input; onPress: () => void; label: string }) {
  const l = lineOf(a, inp, now);
  const grace = inGrace(a, now);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${DEFS[a.id].name}, ${l.text}. Open`} onPress={onPress} style={press}>
      <Card pad={16} style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Badge def={DEFS[a.id]} size={48} earned={false} />
          <View style={{ flex: 1, gap: 2 }}>
            <T size={14} weight="semibold" tint={color.text2}>{`${label}, ${grace ? 'finish within 3 days' : days(daysLeft(a, now))}`}</T>
            <T size={20} weight="bold">{DEFS[a.id].name}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T size={20} weight="bold" tint={color.yellow} style={tab}>{`${l.done}/${a.target}`}</T>
            <T size={13} tint={color.text2}>{l.away}</T>
          </View>
        </View>
        <FillBar pct={l.pct} label={l.text} />
      </Card>
    </Pressable>
  );
}

function OfferRow({ o, text, onPress }: { o: Offer; text: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`New challenge: ${DEFS[o.id].name}. See it`} onPress={onPress} style={press}>
      <Card pad={16}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Badge def={DEFS[o.id]} size={48} earned={false} />
          <View style={{ flex: 1, gap: 2 }}>
            <T size={14} weight="semibold" tint={color.text2}>{text}</T>
            <T size={20} weight="bold">{DEFS[o.id].name}</T>
          </View>
          <Chevron />
        </View>
      </Card>
    </Pressable>
  );
}

/** Cards on Today: the main challenge (active or suggested) and a day special. Never replaces anything. */
export function ChallengeCard({ c, offer, dayOffer, inp, now, onMain, onDay }: { c: Challenges; offer: Offer | null; dayOffer: Offer | null; inp: Input; now: number; onMain: () => void; onDay: (o: Offer | null) => void }) {
  if (c.paused) return null;
  const main = c.active ? <Mini a={c.active} now={now} inp={inp} onPress={onMain} label="Challenge" /> : offer ? <OfferRow o={offer} text={`New challenge, ${KIND_WORD[offer.kind].toLowerCase()}`} onPress={onMain} /> : null;
  const day = c.day ? <Mini a={c.day} now={now} inp={inp} onPress={() => onDay(null)} label="Today" /> : dayOffer ? <OfferRow o={dayOffer} text="A special day" onPress={() => onDay(dayOffer)} /> : null;
  if (!main && !day) return null;
  return <View style={{ gap: 12 }}>{main}{day}</View>;
}

/** What a challenge asks and what stays the same. Accept, or keep the usual plan. */
export function OfferScreen({ offer, onAccept, onKeep, onPick, onBack }: { offer: Offer; onAccept: () => void; onKeep: () => void; onPick: () => void; onBack: () => void }) {
  const d = DEFS[offer.id];
  const day = offer.kind === 'DAY';
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}>
        <LinkButton label="‹ Back" onPress={onBack} />
        <View style={{ alignItems: 'center', gap: 6, paddingVertical: 8 }}>
          <Badge def={d} size={132} earned={false} />
          <T size={14} weight="semibold" tint={color.text2}>{`Challenge, ${KIND_WORD[offer.kind].toLowerCase()}`}</T>
          <T size={34} weight="bold" style={{ textAlign: 'center' }}>{d.name}</T>
          <T size={16} tint={color.text2} style={{ textAlign: 'center' }}>{d.line}</T>
        </View>
        <Card pad={18} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <T size={40} weight="bold" tint={color.yellow} style={tab}>{String(offer.target)}</T>
            <T size={17} weight="semibold">{d.unit}</T>
          </View>
          <T size={14} tint={color.text2}>{day ? 'Today only.' : `${range(offer.startDate, offer.endDate)}. ${offer.kind === 'WEEK' ? '' : 'You get 3 extra days to finish. '}`}Your plan decides what you lift. This only counts what you do.</T>
        </Card>
        <Card pad={18} style={{ gap: 8 }}>
          <T size={17} weight="bold">What stays the same</T>
          <T size={14} tint={color.text2}>Your plan, your sets, your weights and your rest days.</T>
          {d.adds ? <T size={14} tint={color.text2}>{`What it adds: ${d.adds}`}</T> : <T size={14} tint={color.text2}>Nothing is added to your workouts.</T>}
          <T size={14} tint={color.text2}>Miss it and nothing is lost. A new one is offered again.</T>
        </Card>
        <Button label="Accept challenge" onPress={onAccept} />
        <Button label="Keep my usual plan" onPress={onKeep} bg={color.surface2} fg={color.text} height={54} />
        <View style={{ alignItems: 'center' }}><LinkButton label="Pick a different one" onPress={onPick} /></View>
      </ScrollView>
    </View>
  );
}

function Tile({ id, c }: { id: ChallengeId; c: Challenges }) {
  const n = timesDone(c, id);
  const late = c.done.some((d) => d.id === id && d.late) && n === 1;
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Badge def={DEFS[id]} size={72} earned={n > 0} />
      <T size={13} weight="semibold" style={{ textAlign: 'center' }}>{DEFS[id].name}</T>
      <T size={12} tint={color.text2}>{n > 1 ? `${n} times` : n === 1 ? (late ? 'Earned, late' : 'Earned') : 'Not yet'}</T>
    </View>
  );
}

/** Every badge, grouped by length. Earned ones are gold. */
export function TrophyCase({ c, onShare }: { c: Challenges; onShare?: (d: Done) => void }) {
  const kinds: Kind[] = ['WEEK', 'BLOCK', 'QUEST', 'DAY'];
  return (
    <View style={{ gap: 16 }}>
      {kinds.map((k) => {
        const ids = ALL.filter((id) => DEFS[id].kind === k);
        const got = ids.filter((id) => timesDone(c, id) > 0).length;
        return (
          <View key={k} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T size={14} weight="semibold" tint={color.text2}>{KIND_WORD[k]}</T>
              <T size={14} tint={color.text2} style={tab}>{`${got} of ${ids.length}`}</T>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 18 }}>
              {ids.map((id) => {
                const last = [...c.done].reverse().find((d) => d.id === id);
                return (
                  <Pressable key={id} disabled={!last || !onShare} accessibilityRole="button" accessibilityLabel={`${DEFS[id].name}${last ? ', earned. Share it' : ', not earned yet'}`} onPress={() => last && onShare?.(last)} style={{ width: '31%' }}>
                    <Tile id={id} c={c} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The challenge hub: the ones on now, a suggestion, a list by length, and your badges. */
export function ChallengesScreen({ c, inp, now, offer, onOpen, onDrop, onDropDay, onPause, onShare, onBack, backLabel }: { c: Challenges; inp: Input; now: number; offer: Offer | null; onOpen: (o: Offer) => void; onDrop: () => void; onDropDay: () => void; onPause: (p: boolean) => void; onShare: (d: Done) => void; onBack: () => void; backLabel: string }) {
  const a = c.active;
  const l = a ? lineOf(a, inp, now) : null;
  const groups = menu(c, inp, now);
  const stages = a?.id === 'long-game' ? stagesOf(a, inp, now) : null;
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}>
        <View>
          <LinkButton label={`‹ ${backLabel}`} onPress={onBack} />
          <Titled size={34} art="target">Challenges</Titled>
        </View>
        {a && l ? (
          <Card pad={18} style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Ring pct={l.pct} size={96} stroke={10}>
                <T size={22} weight="bold" style={tab}>{`${l.done}/${a.target}`}</T>
              </Ring>
              <View style={{ flex: 1, gap: 2 }}>
                <T size={14} weight="semibold" tint={color.text2}>{`On now, ${inGrace(a, now) ? 'finish within 3 days' : days(daysLeft(a, now))}`}</T>
                <T size={24} weight="bold">{DEFS[a.id].name}</T>
                <T size={14} tint={color.text2}>{`${l.text}. ${l.away}.`}</T>
              </View>
            </View>
            <T size={14} tint={color.text2}>{DEFS[a.id].line}</T>
            {stages ? (
              <View style={{ gap: 10 }}>
                {stages.map((s, i) => (
                  <View key={s.name} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', opacity: s.open ? 1 : 0.5 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: s.met ? color.yellow : color.surface2 }}>
                      <T size={14} weight="bold" tint={s.met ? color.ink : color.text2}>{s.met ? '✓' : String(i + 1)}</T>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T size={15} weight="semibold">{s.name}</T>
                      <T size={13} tint={color.text2}>{s.open ? `${s.need}. ${s.have}.` : s.need}</T>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={{ alignItems: 'flex-start' }}><LinkButton label="Stop this challenge" onPress={onDrop} /></View>
          </Card>
        ) : c.paused ? (
          <Card pad={18} style={{ gap: 6 }}>
            <T size={17} weight="bold">Challenges are paused</T>
            <T size={14} tint={color.text2}>Rest up. Turn them back on when you are ready. Your badges stay.</T>
          </Card>
        ) : offer ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Suggested: ${DEFS[offer.id].name}`} onPress={() => onOpen(offer)} style={press}>
            <Card pad={18} bg={color.yellow} style={{ gap: 4 }}>
              <T size={14} weight="semibold" tint={color.inkSoft}>Suggested for you</T>
              <T size={26} weight="bold" tint={color.ink}>{DEFS[offer.id].name}</T>
              <T size={15} tint={color.inkSoft}>{`${offer.target} ${DEFS[offer.id].unit}. ${DEFS[offer.id].line}`}</T>
            </Card>
          </Pressable>
        ) : (
          <Card pad={18} style={{ gap: 6 }}>
            <T size={17} weight="bold">Nothing to start right now</T>
            <T size={14} tint={color.text2}>A new one is offered every Monday.</T>
          </Card>
        )}

        {c.day ? (
          <Card pad={16} style={{ gap: 6 }}>
            <T size={14} weight="semibold" tint={color.text2}>Today</T>
            <T size={20} weight="bold">{DEFS[c.day.id].name}</T>
            <T size={14} tint={color.text2}>{`${lineOf(c.day, inp, now).text}. ${DEFS[c.day.id].line}`}</T>
            <View style={{ alignItems: 'flex-start' }}><LinkButton label="Stop this one" onPress={onDropDay} /></View>
          </Card>
        ) : null}

        {!c.paused ? groups.map((g) => (
          <View key={g.title} style={{ gap: 8 }}>
            <T size={17} weight="bold">{`Pick one yourself: ${g.title.toLowerCase()}`}</T>
            <Card pad={0} style={{ overflow: 'hidden' }}>
              {g.offers.map((o, i) => (
                <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={`${DEFS[o.id].name}, ${o.target} ${DEFS[o.id].unit}`} onPress={() => onOpen(o)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: color.line, backgroundColor: pressed ? color.surface2 : 'transparent' })}>
                  <Badge def={DEFS[o.id]} size={44} earned={timesDone(c, o.id) > 0} />
                  <View style={{ flex: 1 }}>
                    <T size={16} weight="semibold">{DEFS[o.id].name}</T>
                    <T size={13} tint={color.text2}>{`${o.target} ${DEFS[o.id].unit}`}</T>
                  </View>
                  <Chevron />
                </Pressable>
              ))}
            </Card>
          </View>
        )) : null}

        <View style={{ gap: 8 }}>
          <T size={17} weight="bold">Your badges</T>
          <Card pad={18}><TrophyCase c={c} onShare={onShare} /></Card>
          <T size={13} tint={color.text2}>Tap a badge you earned to make a picture to share.</T>
        </View>

        <Card pad={16} style={{ gap: 8 }}>
          <Toggle on={c.paused} onPress={() => onPause(!c.paused)} label="Pause challenges" />
          <T size={13} tint={color.text2}>For illness or injury. Nothing is offered while paused.</T>
        </Card>
      </ScrollView>
    </View>
  );
}

/** Shown once when a challenge is finished. The badge pops in. */
export function ChallengeDone({ d, onClose, onShare }: { d: Done | null; onClose: () => void; onShare: (d: Done) => void }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!d) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.bezier(0.23, 1, 0.32, 1), useNativeDriver: true }).start();
  }, [d, v]);
  if (!d) return null;
  const def = DEFS[d.id];
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 24 }}>
        <Card pad={24} radius={32} style={{ alignItems: 'center', gap: 8 }}>
          <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
            <Badge def={def} size={168} />
          </Animated.View>
          <T size={14} weight="semibold" tint={color.text2}>{d.late ? 'Challenge done, a little late' : 'Challenge done'}</T>
          <T size={32} weight="bold" style={{ textAlign: 'center' }}>{def.name}</T>
          <T size={15} tint={color.text2} style={{ textAlign: 'center' }}>It is in your badges on the Progress tab. Kept for good.</T>
          <View style={{ alignSelf: 'stretch', marginTop: 8, gap: 8 }}>
            <Button label="Share it" onPress={() => onShare(d)} />
            <Button label="Nice" onPress={onClose} bg={color.surface2} fg={color.text} height={54} />
          </View>
        </Card>
      </View>
    </Modal>
  );
}

const INKS = [{ k: 'dark', bg: '#0A0A0B', fg: '#F5F5F2', sub: '#A4A4AD' }, { k: 'light', bg: '#F5F5F2', fg: color.ink, sub: '#5C5C63' }] as const;

/** A 9:16 picture of a finished challenge: the badge, the dates and the real numbers. Stays on the phone until you share it. */
export function PosterScreen({ d, inp, onBack }: { d: Done; inp: Input; onBack: () => void }) {
  const { width, height } = useWindowDimensions();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [look, setLook] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const def = DEFS[d.id];
  const st = posterStats(d, inp);
  const w = Math.min(width - 48, ((height - 250) * 9) / 16);
  const h = (w * 16) / 9;
  const ink = INKS[look];
  const lines = [
    d.kind === 'DAY' ? null : `${st.sessions} session${st.sessions === 1 ? '' : 's'}`,
    st.records ? `${st.records} new record${st.records === 1 ? '' : 's'}` : null,
  ].filter(Boolean) as string[];
  const send = async () => {
    if (busy) return;
    setBusy(true);
    setMsg('');
    try {
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920, sizeUnit: 'px', fileName: `irritator-${d.id}-${d.startDate}` });
      if (!(await Sharing.isAvailableAsync())) return setMsg('Sharing is not available on this phone.');
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your badge' });
    } catch {
      setMsg('Could not make the picture. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black, paddingTop: topInset - 12, alignItems: 'center' }}>
      <View style={{ alignSelf: 'stretch', paddingHorizontal: 12 }}><LinkButton label="‹ Back" onPress={onBack} /></View>
      <View ref={ref} collapsable={false} style={{ width: w, height: h, backgroundColor: ink.bg, borderRadius: 0, alignItems: 'center', justifyContent: 'center', gap: h * 0.02 }}>
        <Badge def={def} size={w * 0.62} />
        <Text allowFontScaling={false} style={{ fontFamily: font.display, fontSize: w * 0.1, color: ink.fg, marginTop: h * 0.02, textAlign: 'center' }}>{def.name}</Text>
        <Text allowFontScaling={false} style={{ fontFamily: font.semibold, fontSize: w * 0.04, color: ink.sub }}>{range(d.startDate, d.endDate)}</Text>
        {lines.length ? <Text allowFontScaling={false} style={{ fontFamily: font.bold, fontSize: w * 0.05, color: ink.fg, marginTop: h * 0.02 }}>{lines.join('  and  ')}</Text> : null}
        <Text allowFontScaling={false} style={{ position: 'absolute', bottom: h * 0.04, fontFamily: font.display, fontSize: w * 0.04, color: ink.sub, letterSpacing: 2 }}>IRRITATOR</Text>
      </View>
      <View style={{ alignSelf: 'stretch', padding: 16, gap: 10 }}>
        {msg ? <T size={13} tint="#F3E7A0">{msg}</T> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {INKS.map((x, i) => (
            <Pressable key={x.k} accessibilityRole="button" accessibilityState={{ selected: look === i }} onPress={() => setLook(i)} style={({ pressed }) => ({ flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: look === i ? color.yellow : color.surface2, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <T size={14} weight="semibold" tint={look === i ? color.ink : color.text}>{x.k === 'dark' ? 'Dark' : 'Light'}</T>
            </Pressable>
          ))}
        </View>
        <Button label={busy ? 'Making picture' : 'Share'} onPress={send} disabled={busy} height={56} />
      </View>
    </View>
  );
}
