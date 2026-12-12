import { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, View } from 'react-native';

import { Ring } from './art';
import { Badge } from './challengeArt';
import { ALL, DEFS, daysLeft, lineOf, menu, timesDone, type Active, type Challenges, type ChallengeId, type Input, type Offer } from './challengeCore';
import { color } from './theme';
import { Button, Card, Chevron, LinkButton, T, Titled, Toggle, topInset } from './ui';
import { FillBar } from './viz';

const press = ({ pressed }: { pressed: boolean }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] });
const days = (n: number) => (n === 0 ? 'Last day' : n === 1 ? '1 day left' : `${n} days left`);

/** A card on Today. Shows the active challenge, or this week's suggestion. Never replaces anything. */
export function ChallengeCard({ c, offer, inp, now, onPress }: { c: Challenges; offer: Offer | null; inp: Input; now: number; onPress: () => void }) {
  if (c.paused) return null;
  if (c.active) {
    const a = c.active;
    const l = lineOf(a, inp);
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${DEFS[a.id].name}, ${l.text}. Open`} onPress={onPress} style={press}>
        <Card pad={16} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Badge def={DEFS[a.id]} size={48} earned={false} />
            <View style={{ flex: 1, gap: 2 }}>
              <T size={14} weight="semibold" tint={color.text2}>{`Challenge, ${days(daysLeft(a, now))}`}</T>
              <T size={20} weight="bold">{DEFS[a.id].name}</T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T size={20} weight="bold" tint={color.yellow} style={{ fontVariant: ['tabular-nums'] }}>{`${l.done}/${a.target}`}</T>
              <T size={13} tint={color.text2}>{l.away}</T>
            </View>
          </View>
          <FillBar pct={l.pct} label={l.text} />
        </Card>
      </Pressable>
    );
  }
  if (!offer) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`New challenge: ${DEFS[offer.id].name}. See it`} onPress={onPress} style={press}>
      <Card pad={16}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Badge def={DEFS[offer.id]} size={48} earned={false} />
          <View style={{ flex: 1, gap: 2 }}>
            <T size={14} weight="semibold" tint={color.text2}>New challenge this week</T>
            <T size={20} weight="bold">{DEFS[offer.id].name}</T>
          </View>
          <Chevron />
        </View>
      </Card>
    </Pressable>
  );
}

/** What a challenge asks and what stays the same. Accept, or keep the usual plan. */
export function OfferScreen({ offer, onAccept, onKeep, onPick, onBack }: { offer: Offer; onAccept: () => void; onKeep: () => void; onPick: () => void; onBack: () => void }) {
  const d = DEFS[offer.id];
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}>
        <LinkButton label="‹ Back" onPress={onBack} />
        <View style={{ alignItems: 'center', gap: 6, paddingVertical: 8 }}>
          <Badge def={d} size={132} earned={false} />
          <T size={14} weight="semibold" tint={color.text2}>Challenge for this week</T>
          <T size={34} weight="bold" style={{ textAlign: 'center' }}>{d.name}</T>
          <T size={16} tint={color.text2} style={{ textAlign: 'center' }}>{d.line}</T>
        </View>
        <Card pad={18} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <T size={40} weight="bold" tint={color.yellow} style={{ fontVariant: ['tabular-nums'] }}>{String(offer.target)}</T>
            <T size={17} weight="semibold">{d.unit}</T>
          </View>
          <T size={14} tint={color.text2}>Monday to Sunday. Your plan decides what you lift. This only counts what you do.</T>
        </Card>
        <Card pad={18} style={{ gap: 8 }}>
          <T size={17} weight="bold">What stays the same</T>
          <T size={14} tint={color.text2}>Your plan, your sets, your weights and your rest days. Nothing is added to your workouts.</T>
          <T size={14} tint={color.text2}>Miss it and nothing is lost. The next one is just offered again.</T>
        </Card>
        <Button label="Accept challenge" onPress={onAccept} />
        <Button label="Keep my usual plan" onPress={onKeep} bg={color.surface2} fg={color.text} height={54} />
        <View style={{ alignItems: 'center' }}><LinkButton label="Pick a different one" onPress={onPick} /></View>
      </ScrollView>
    </View>
  );
}

function Mini({ id, c }: { id: ChallengeId; c: Challenges }) {
  const n = timesDone(c, id);
  return (
    <View style={{ width: '31%', alignItems: 'center', gap: 6 }}>
      <Badge def={DEFS[id]} size={72} earned={n > 0} />
      <T size={13} weight="semibold" style={{ textAlign: 'center' }}>{DEFS[id].name}</T>
      <T size={12} tint={color.text2}>{n > 1 ? `${n} times` : n === 1 ? 'Earned' : 'Not yet'}</T>
    </View>
  );
}

/** All badges you have earned, and the ones still waiting. */
export function TrophyRow({ c }: { c: Challenges }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between' }}>
      {ALL.map((id) => <Mini key={id} id={id} c={c} />)}
    </View>
  );
}

/** The challenge hub: the one on now, the suggestion, a short list, and your badges. */
export function ChallengesScreen({ c, inp, now, offer, onOpen, onDrop, onPause, onBack, backLabel }: { c: Challenges; inp: Input; now: number; offer: Offer | null; onOpen: (o: Offer) => void; onDrop: () => void; onPause: (p: boolean) => void; onBack: () => void; backLabel: string }) {
  const a: Active | null = c.active;
  const l = a ? lineOf(a, inp) : null;
  const options = menu(inp, now).filter((o) => o.id !== a?.id);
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
                <T size={22} weight="bold" style={{ fontVariant: ['tabular-nums'] }}>{`${l.done}/${a.target}`}</T>
              </Ring>
              <View style={{ flex: 1, gap: 2 }}>
                <T size={14} weight="semibold" tint={color.text2}>{`On now, ${days(daysLeft(a, now))}`}</T>
                <T size={24} weight="bold">{DEFS[a.id].name}</T>
                <T size={14} tint={color.text2}>{`${l.text}. ${l.away}.`}</T>
              </View>
            </View>
            <T size={14} tint={color.text2}>{DEFS[a.id].line}</T>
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
              <T size={14} weight="semibold" tint={color.inkSoft}>Suggested for you this week</T>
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

        {!a && !c.paused ? (
          <View style={{ gap: 8 }}>
            <T size={17} weight="bold">Pick one yourself</T>
            <Card pad={0} style={{ overflow: 'hidden' }}>
              {options.map((o, i) => (
                <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={`${DEFS[o.id].name}, ${o.target} ${DEFS[o.id].unit}`} onPress={() => onOpen(o)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: color.line, backgroundColor: pressed ? color.surface2 : 'transparent' })}>
                  <Badge def={DEFS[o.id]} size={44} earned={timesDone(c, o.id) > 0} />
                  <View style={{ flex: 1 }}>
                    <T size={16} weight="semibold">{DEFS[o.id].name}</T>
                    <T size={13} tint={color.text2}>{`${o.target} ${DEFS[o.id].unit} this week`}</T>
                  </View>
                  <Chevron />
                </Pressable>
              ))}
            </Card>
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <T size={17} weight="bold">Your badges</T>
          <Card pad={18}><TrophyRow c={c} /></Card>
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
export function ChallengeDone({ id, onClose }: { id: ChallengeId | null; onClose: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!id) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.bezier(0.23, 1, 0.32, 1), useNativeDriver: true }).start();
  }, [id, v]);
  if (!id) return null;
  const d = DEFS[id];
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 24 }}>
        <Card pad={24} radius={32} style={{ alignItems: 'center', gap: 8 }}>
          <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
            <Badge def={d} size={168} />
          </Animated.View>
          <T size={14} weight="semibold" tint={color.text2}>Challenge done</T>
          <T size={32} weight="bold" style={{ textAlign: 'center' }}>{d.name}</T>
          <T size={15} tint={color.text2} style={{ textAlign: 'center' }}>It is in your badges on the Progress tab. Kept for good.</T>
          <View style={{ alignSelf: 'stretch', marginTop: 8 }}><Button label="Nice" onPress={onClose} /></View>
        </Card>
      </View>
    </Modal>
  );
}
