import {
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  HankenGrotesk_700Bold,
} from '@expo-google-fonts/hanken-grotesk';
import { Sora_800ExtraBold } from '@expo-google-fonts/sora';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Platform, Pressable, Text, View } from 'react-native';

import {
  cancelAlarm,
  cancelNags,
  checkIn,
  closeToday,
  dismissAlarm,
  excuseToday,
  ensureChannels,
  ensurePermissions,
  openBatterySettings,
  scheduleAlarm,
  topUpRings,
  skipToday,
  missToday,
} from './src/alarm';
import { newId } from './src/id';
import { checkAtGym, currentPlace, distanceM, HOME_LEFT_M, quietPlace } from './src/gym';
import { OnboardFlow } from './src/onboardFlow';
import { ExerciseScreen } from './src/exerciseScreen';
import { ExerciseLibraryScreen } from './src/exerciseLibrary';
import { kindOf } from './src/kinds';
import { isMissed, phaseOf, timeOnDay } from './src/phase';
import { rescheduleBedtime } from './src/sleep';
import {
  ClearedScreen,
  CountdownScreen,
  ExcuseScreen,
  OnWayScreen,
  PlacesScreen,
  RingingScreen,
  RunDoneScreen,
  ScheduleScreen,
  SettingsScreen,
  TakeoverScreen,
  TodayScreen,
} from './src/screens';
import { loadState, saveState, State, type Gym } from './src/store';
import { onOutsideSave, STATE_KEY } from './src/outsideSave';
import { color, font } from './src/theme';
import { FadeIn, TabBar, topInset, useNow } from './src/ui';
import { HealthScreen } from './src/healthScreens';
import notifee from 'react-native-notify-kit';
import { MenuScreen } from './src/menuScreens';
import { rescheduleShop } from './src/shopNotify';
import { monthKeyOf } from './src/shopCore';
import { ShopDishesScreen, ShopHistoryScreen, ShopScreen, shopDue, useShop } from './src/shopScreens';
import { loadOf, trainingFor, workoutMinOf } from './src/menuGlue';
import { onRoute } from './src/nav';
import { rescheduleReview } from './src/reviewNotify';
import { findRecentRun, HealthData, mergeWeights, readHealthData, runSummary } from './src/health';
import { sleepCard, wakeAt as sleepWakeAt } from './src/sleepCore';
import { focusOf, pctOf } from './src/todayCore';
import { achievementsOf, earnedIds } from './src/achievementsCore';
import { BadgePopup } from './src/badgePopup';
import * as CH from './src/challengeCore';
import { rescheduleChallenge } from './src/challengeNotify';
import { ChallengeCard, ChallengeDone, ChallengesScreen, OfferScreen, PosterScreen, TrophyCase } from './src/challengeScreens';
import { useChallenges } from './src/challengeStore';
import { MeasureScreen, useMeasures } from './src/measureScreen';
import { seriesOf } from './src/measureCore';
import { FastingScreen, PlanScreen, TargetsScreen, useFood } from './src/foodScreens';
import { dayTypeOf, Meal, targetFor, totalsOf } from './src/food';
import { ProgressScreen, WeightCard } from './src/progressScreen';
import { BodyScreen, CompareScreen, LogTodayScreen, ProgressHome, type Section } from './src/bodyScreens';
import { AddToSlotScreen, FoodHome, SlotsScreen } from './src/mealScreens';
import { LiftScreen, MonthlyScreen, MonthlyStrip, RunsScreen, ShowExtra, SiteScreen, StrengthExtra } from './src/bodyScreens2';
import { putWeight, removeWeight } from './src/bodyExtraCore';
import { rescheduleMeasure } from './src/bodyNotify';
import { useBodyPrefs } from './src/bodyPrefs';
import type { Site } from './src/measureCore';
import { PRWallScreen } from './src/prWall';
import { bumpsFor, goalOf, mlText, setWeight, totalOf } from './src/waterCore';
import { lastDays, ymd } from './src/progressCore';
import { weekReview } from './src/reviewCore';
import { ReviewScreen } from './src/reviewScreen';
import { suggestedRestKcal } from './src/food';
import { goalPlan, goalProblem, goalSkipLine, safetyOf } from './src/goalCore';
import { useTimePicker } from './src/timePicker';
import { BackupScreen } from './src/backupScreen';
import { PrivacyScreen } from './src/privacyScreen';
import { UpdateScreen } from './src/updateScreen';
import { TrainScreen, TrainSetupScreen, usePlan } from './src/planScreens';
import { LiftsScreen } from './src/plScreens';
import { loadSport } from './src/sport';
import type { WodFormat, WodMove } from './src/sportLogCore';
import { LogWodScreen, MyWodsScreen, TodayWodScreen } from './src/wodScreens';
import { LogCombatScreen, MyCombatScreen } from './src/combatScreens';
import { RoundTimerScreen } from './src/roundTimerScreen';
import { LogRunScreen, MyRunsScreen } from './src/runScreens';
import { SportScreen } from './src/sportScreens';
import { askBackground, syncGeofences } from './src/geofence';
import { useWorkouts, WorkoutScreen } from './src/workoutScreen';
import { activeVisit, doneCount, endVisit, startVisit, startSession, syncWithPlan } from './src/workout';
import { cancelLogReminder, notifyLeftGym, scheduleLogReminder } from './src/workoutNotify';
import { autoAdjust, makePlan, scheduleOf, todayOf } from './src/planCore';
import { StarterScreen, StarterSettingsScreen, useStarter } from './src/starterScreens';
import { CommitScreen, GoalsScreen, SafetyScreen } from './src/goalScreens';
import { isMinor } from './src/food';
import { useWater, WaterScreen, WaterSettingsScreen } from './src/waterScreens';

type Route = 'measure' | 'today' | 'food' | 'addMeal' | 'fasting' | 'targets' | 'plan' | 'health' | 'water' | 'progress' | 'review' | 'waterSettings' | 'starterSettings' | 'backup' | 'updates' | 'train' | 'trainSetup' | 'workout' | 'goals' | 'commit' | 'safety' | 'settings' | 'schedule' | 'places' | 'exercise' | 'library' | 'privacy' | 'prs' | 'challenges' | 'challengeOffer' | 'challengePoster' | 'progBody' | 'progStrength' | 'progShow' | 'progCompare' | 'progTrophies' | 'logToday' | 'progSite' | 'progLift' | 'monthly' | 'progRuns' | 'slots' | 'menu' | 'shop' | 'shopDishes' | 'shopHistory' | 'sport' | 'lifts' | 'myRuns' | 'logRun' | 'roundTimer' | 'myCombat' | 'logCombat' | 'myWods' | 'logWod' | 'todayWod';

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Sora_800ExtraBold,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
  });
  const [state, setState] = useState<State>(loadState);
  const [notes, setNotes] = useState<string[]>([]);
  const [route, setRoute] = useState<Route>('today');
  const [wodPre, setWodPre] = useState<{ format: WodFormat; moves: WodMove[]; capMin?: number } | null>(null);
  const [from, setFrom] = useState<Route>('settings');
  const [exName, setExName] = useState('');
  // Errors show on every screen, so a failure can never happen silently.
  const [error, setError] = useState<string | null>(null);
  // Plain messages (like "you're too far") are not bugs, so they get their own banner text.
  const [notice, setNotice] = useState<string | null>(null);
  const [setup, setSetup] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [excusing, setExcusing] = useState(false);
  const [runDone, setRunDone] = useState(false);
  // Remember what today was, so the cleared screen can say "run" after the next alarm is set.
  const [wasRun, setWasRun] = useState(false);
  const checking = useRef(false);
  const now = useNow(1000);
  const water = useWater();
  const food = useFood();
  const shop = useShop();
  const [shopMonth, setShopMonth] = useState('');

  // Extras from Health Connect (sleep, weight, calories burned). Read at start, when the app comes back, and every 10 minutes.
  const [hd, setHd] = useState<HealthData | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let alive = true;
    const load = () =>
      readHealthData()
        .then((d) => alive && setHd(d))
        .catch(() => {});
    load();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && load());
    const id = setInterval(load, 10 * 60_000);
    return () => {
      alive = false;
      sub.remove();
      clearInterval(id);
    };
  }, []);
  // Weigh-ins from a scale or watch fill days you did not weigh yourself. Your own entries are never replaced.
  const changeWeights = water.change;
  useEffect(() => {
    if (!hd?.weights.length) return;
    changeWeights((x) => {
      const merged = mergeWeights(x.weightLog, hd.weights);
      return merged === x.weightLog ? x : { ...x, weightLog: merged, weightKg: merged[merged.length - 1].kg };
    });
  }, [hd, changeWeights]);
  const lastNight = hd?.nights[ymd(Date.now())];
  const [targetsFrom, setTargetsFrom] = useState<Route>('food');
  const [editMeal, setEditMeal] = useState<Meal | null>(null);
  const foodToday = totalsOf(food.f, now);
  const foodDay = { gym: 'Gym day', run: 'Run day', rest: 'Rest day' }[dayTypeOf(state.days, state.kinds, now)];
  const starter = useStarter();
  const plan = usePlan();
  /** How hard the session is on a day, from the plan. Normal when there is no plan or it is a rest day. */
  const loadOn = (ts: number) => {
    const wd = new Date(ts).getDay();
    return loadOf(plan.saved?.plan.days[wd] ?? (state.days[wd] ? { kind: 'gym', focus: 'push', minutes: 50 } : null));
  };
  const foodTarget = targetFor(food.f.targets, water.w.weightKg, dayTypeOf(state.days, state.kinds, now), loadOn(now));
  const workouts = useWorkouts();
  const chs = useChallenges();
  const [offerPick, setOfferPick] = useState<CH.Offer | null>(null);
  const [chDone, setChDone] = useState<CH.Done | null>(null);
  const [poster, setPoster] = useState<CH.Done | null>(null);
  const measures = useMeasures();
  const bodyPrefs = useBodyPrefs();
  const units = bodyPrefs.p.units;
  const [siteSel, setSiteSel] = useState<Site | 'weight'>('waist');
  const [liftSel, setLiftSel] = useState('');
  const [addSlot, setAddSlot] = useState<string | null>(null);
  const monthlyStrip = (back: Route) => <MonthlyStrip prefs={bodyPrefs.p} firstDate={[...water.w.weightLog.map((x) => ymd(x.t)), ...Object.keys(measures.m.entries)].sort()[0] ?? null} today={ymd(now)} onOpen={() => go('monthly', back)} />;
  const planCtx = {
    goal: food.f.targets.goal,
    minor: isMinor(food.f.targets),
    heart: food.f.targets.health.includes('heart'),
    hideWeight: safetyOf(food.f.targets.health).hideWeight,
    scheduled: state.days.filter(Boolean).length,
  };
  const safety = safetyOf(food.f.targets.health);
  // The goal line on the skip screen. Needs a usable goal weight, your weight, and a goal of lose or build.
  const goalText = (() => {
    const t = food.f.targets;
    const w = water.w.weightKg;
    if (safety.hideWeight || t.goalKg == null || w == null) return null;
    if (goalProblem({ goalKg: t.goalKg, weightKg: w, heightCm: t.heightCm, goal: t.goal, minor: isMinor(t) })) return null;
    return goalSkipLine(goalPlan({ goalKg: t.goalKg, weightKg: w, goal: t.goal, now: Date.now() }), t.goalKg, state.days.filter(Boolean).length, t.commit?.goalKg === t.goalKg, bodyPrefs.p.units);
  })();
  const missing = useRef(false);

  // Bedtime reminders follow the alarm. Redo them whenever the alarm, days or sleep hours change.
  const bedKey = JSON.stringify([state.sleep, state.alarmHour, state.alarmMinute, state.dayTimes, state.days, state.alarmAt]);
  useEffect(() => {
    rescheduleBedtime(state).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bedKey]);

  useEffect(() => {
    ensureChannels().catch((e) => setError(`Could not create notification channels: ${message(e)}`));
  }, []);

  // The background geofence task can check you in while the app is open. Take its save, or the next change here writes the old copy back over it.
  useEffect(() => onOutsideSave<State>(STATE_KEY, setState), []);

  const update = useCallback((patch: Partial<State>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      saveState(next);
      return next;
    });
  }, []);

  const run = useCallback(
    async (fn: () => Promise<Partial<State> | void>) => {
      try {
        const patch = await fn();
        if (patch) update(patch);
      } catch (e) {
        setError(`Something went wrong: ${message(e)}`);
      }
    },
    [update],
  );

  // While the alarm is ringing and not dismissed, make sure the re-rings are queued. Done on start and whenever the app comes to the front,
  // so a reboot does not leave them unqueued until the ringing screen is opened.
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    const top = () => {
      const s = latest.current;
      if (s.alarmAt != null && s.dismissedAt == null && Date.now() >= s.alarmAt) void topUpRings(s).catch(() => {});
    };
    top();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && top());
    return () => sub.remove();
  }, []);

  // Hooks must stay above the early return for fonts, or the hook count changes once fonts load.
  const laterPicker = useTimePicker('Leave home at');

  // New achievements are announced once. The first look only marks the ones you already have, so nothing floods in.
  const earnedNow = useMemo(
    () => earnedIds(achievementsOf({ history: state.history, streak: state.streak, bestStreak: state.bestStreak, workouts: workouts.w })),
    [state.history, state.streak, state.bestStreak, workouts.w],
  );
  const chInput = useMemo<CH.Input>(
    () => ({ history: state.history, workouts: workouts.w, planSessions: plan.saved?.plan.sessions ?? state.days.filter(Boolean).length }),
    [state.history, workouts.w, plan.saved, state.days],
  );
  const chOffer = useMemo(() => CH.suggest(chs.c, chInput, now), [chs.c, chInput, ymd(now)]);
  useEffect(() => {
    // A day challenge runs beside the main one, so it settles even when there is no main challenge.
    if (!chs.c.active && !chs.c.day) return;
    const r = CH.reconcile(chs.c, chInput, Date.now());
    if (r.next === chs.c) return;
    chs.change(() => r.next);
    if (r.completed) setChDone(r.completed);
  }, [chInput, chs.c, ymd(now)]);
  const chDayOffer = useMemo(() => CH.suggestDay(chs.c, chInput, now), [chs.c, chInput, ymd(now)]);
  // One reminder on the last day, only when you are 1 or 2 away.
  useEffect(() => {
    rescheduleChallenge(chs.c.active, chInput).catch(() => {});
  }, [chs.c.active, chInput]);
  const freshBadges = useMemo(() => (state.badgesSeen ? earnedNow.filter((id) => !state.badgesSeen!.includes(id)) : []), [earnedNow, state.badgesSeen]);
  useEffect(() => {
    if (state.onboarded && state.badgesSeen == null) update({ badgesSeen: earnedNow });
  }, [state.onboarded, state.badgesSeen, earnedNow, update]);

  // Notice leaving with the app closed: keep the watched places in step with the saved ones.
  useEffect(() => {
    syncGeofences(state).catch(() => {});
  }, [state.bgLeave, state.autoCheckIn, state.home, state.gyms, state.gymRadius]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleBgLeave = () =>
    run(async () => {
      if (state.bgLeave) return { bgLeave: false };
      if (!(await askBackground())) throw new Error('Location must be allowed "All the time". Open the app settings, Permissions, Location, and choose All the time, then try again.');
      return { bgLeave: true };
    });

  // Once a day, if the training plan is your alarm schedule, look at the last two weeks and ease or move it if it is not working.
  const planChange = plan.change;
  const planSaved = plan.saved;
  const historyLen = state.history.length;
  useEffect(() => {
    if (!planSaved || !planSaved.appliedAt) return;
    const t = Date.now();
    const r = autoAdjust(planSaved.input, planSaved.tune, lastDays(state.history, state.days, t, 14), t, ymd(t));
    if (!r || r.tune === planSaved.tune) return;
    const next = makePlan(planSaved.input, r.tune);
    planChange((cur) => (cur ? { ...cur, tune: r.tune, plan: next } : cur));
    if (r.text) {
      const sc = scheduleOf(next);
      update({ days: sc.days, kinds: sc.kinds });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planSaved?.appliedAt, historyLen, planChange]);

  // Copy the week plan into the water goal bumps, so the notification handler can know today's goal with the app closed.
  const bumps = bumpsFor(state.days, state.kinds);
  const bumpsKey = bumps.join(',');
  const savedBumps = (water.w.bumps ?? []).join(',');
  const changeWater = water.change;
  useEffect(() => {
    if (bumpsKey !== savedBumps) changeWater((x) => ({ ...x, bumps: bumpsKey.split(',').map(Number) }));
  }, [bumpsKey, savedBumps, changeWater]);

  // If the day was missed completely (no check-in long after leave-by), log it as missed (every such day, if the app was closed for a while), reset the streak and set the next alarm.
  useEffect(() => {
    if (!isMissed(state, now) || missing.current) return;
    missing.current = true;
    run(() => missToday(state)).finally(() => {
      missing.current = false;
    });
  }, [now, state, run]);

  // While the countdown is on and a home is saved, look for you leaving. Foreground only: the app is open on this screen.
  const watching = state.home != null && ['countdown', 'late', 'takeover'].includes(phaseOf(state, now));
  useEffect(() => {
    if (!watching) return;
    let alive = true;
    const home = state.home!;
    const look = async () => {
      try {
        const here = await quietPlace();
        if (!alive || !here) return;
        if (distanceM(here, home) > HOME_LEFT_M) {
          await cancelNags();
          if (alive) update({ leftHomeAt: Date.now() });
        }
      } catch {
        // A missed reading is fine. The next one is 15 seconds away.
      }
    };
    look();
    const id = setInterval(look, 15_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [watching, state.home, update]);

  // At the gym: from the moment the workout check starts, Today shows the routine. The phone reminds you to log it.
  const wChange = workouts.change;
  const wState = workouts.w;
  const todayKey = ymd(now);
  const todaySession = wState.sessions[todayKey];
  const loggedToday = todaySession?.finishedAt != null;
  const visit = activeVisit(wState, now);
  const planToday = plan.saved?.plan.days[new Date(now).getDay()] ?? null;
  /** When the workout is on a day and how hard it is, for the meal menu. Today uses the time the workout actually started. */
  const trainingOn = (ts: number) => {
    const wd = new Date(ts).getDay();
    const dayPlan = plan.saved?.plan.days[wd] ?? (state.days[wd] ? { kind: 'gym', focus: 'push', minutes: 50 } : null);
    const isToday = ymd(ts) === todayKey;
    return trainingFor(dayPlan, timeOnDay(state, wd), isToday ? workoutMinOf(todaySession) : null);
  };
  const shopCtx = { api: food, now, weightKg: water.w.weightKg, days: state.days, kinds: state.kinds, training: trainingOn, loadOn, imperial: units.weight === 'lb' };
  useEffect(() => {
    if (loggedToday) cancelLogReminder().catch(() => {});
  }, [loggedToday]);
  // Foreground only: while the app is open, notice you walking out of the gym area.
  const visitAt = visit?.at;
  const visitGym = visit?.gymId ?? null;
  useEffect(() => {
    if (visitAt == null || !state.gyms.length) return;
    let alive = true;
    const g = state.gyms.find((x) => x.id === visitGym) ?? state.gyms.find((x) => x.id === state.activeGymId) ?? state.gyms[0];
    const look = async () => {
      try {
        const here = await quietPlace();
        if (!alive || !here) return;
        if (distanceM(here, { lat: g.lat, lng: g.lng }) > state.gymRadius + 75) {
          wChange(endVisit);
          if (!loggedToday) notifyLeftGym().catch(() => {});
        }
      } catch {
        // The next look is 3 minutes away.
      }
    };
    const id = setInterval(look, 3 * 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [visitAt, visitGym, state.gyms, state.gymRadius, state.activeGymId, loggedToday, wChange]);
  // Also after you have checked in today on a gym day, so the Log button stays on Today until the workout is logged.
  const checkedInToday = state.checkedInAt != null && ymd(state.checkedInAt) === todayKey;
  const gymDayDone = checkedInToday && planToday != null && planToday.kind === 'gym';
  const gymNow = (() => {
    if ((!visit && !gymDayDone) || loggedToday) return null;
    const sess = todaySession ? syncWithPlan(todaySession, planToday, workouts.w) : startSession(todayKey, planToday, workouts.w);
    const t = planToday && planToday.kind !== 'rest' ? planToday : null;
    return { title: t ? t.title : 'Extra training', minutes: t ? t.minutes : 0, all: sess.exercises.map((e) => ({ name: e.name, dose: e.planned ? e.dose : 'extra' })), done: doneCount(sess), total: sess.exercises.length, finished: loggedToday };
  })();

  // Which part of the day matters now: Today lights that card and moves it to the top.
  const wakeMs = sleepWakeAt(state, now);
  const todayFocus = focusOf({
    now,
    alarmAt: state.alarmAt,
    atGym: !!gymNow && !loggedToday,
    loggedAt: todaySession?.finishedAt ?? null,
    workoutWaiting: !loggedToday && !!todayOf(plan.saved?.plan, now),
    mealTimes: food.f.remind.times,
    mealsOn: !safety.hideFood,
    eatenKcal: foodToday.kcal,
    targetKcal: foodTarget.kcal,
    bedAt: state.sleep.enabled && wakeMs != null ? wakeMs - state.sleep.hours * 3_600_000 : null,
    wakeAt: state.sleep.enabled ? wakeMs : null,
  });


  // Sunday review reminders, and opening the review when its notification is tapped.
  useEffect(() => {
    rescheduleReview(state.reviewNotify).catch(() => {});
  }, [state.reviewNotify]);
  const rem = bodyPrefs.p.remind;
  const shopRemind = shop.store.remind && !safety.hideFood && !safety.noSuggest;
  const thisMonth = monthKeyOf(now);
  useEffect(() => {
    rescheduleShop(shopRemind).catch(() => {});
  }, [shopRemind, thisMonth]);
  useEffect(() => {
    rescheduleMeasure(rem).catch(() => {});
  }, [rem.on, rem.day, rem.hour]);
  useEffect(() => {
    const open = (r?: unknown) => {
      if (r === 'review') setRoute('review');
      if (r === 'logToday') { setFrom('progress'); setRoute('logToday'); }
      if (r === 'challenges') { setFrom('today'); setRoute('challenges'); }
      if (r === 'workout') setRoute('workout');
      if (r === 'shop') { setFrom('food'); setRoute('shop'); }
      if (r === 'move') setRoute('today');
      if (r === 'addMeal') {
        setEditMeal(null);
        setAddSlot(null);
        setRoute('addMeal');
      }
    };
    notifee
      .getInitialNotification()
      .then((n) => open(n?.notification?.data?.route))
      .catch(() => {});
    return onRoute(open);
  }, []);

  // Device back button: step back through the app instead of leaving it. Screens with their own steps register a handler of their own.
  const prevRoute = useRef<Route>('today');
  const lastRoute = useRef<Route>('today');
  if (lastRoute.current !== route) {
    prevRoute.current = lastRoute.current;
    lastRoute.current = route;
  }
  const backRef = useRef<() => boolean>(() => false);
  backRef.current = () => {
    if (excusing) return setExcusing(false), true;
    if (runDone) return setRunDone(false), true;
    if (skipping) return setSkipping(false), true;
    if (setup || !state.onboarded) return false;
    const parent: Partial<Record<Route, Route>> = {
      settings: 'today', progress: 'today', food: 'today', water: 'today',
      train: 'settings', trainSetup: plan.saved ? 'train' : 'settings',
      workout: prevRoute.current === 'train' ? 'train' : 'today',
      exercise: from, library: 'settings', updates: 'settings', privacy: 'settings', backup: 'settings', starterSettings: 'settings', health: 'settings',
      safety: food.f.targets.healthAsked ? 'settings' : 'today',
      challenges: from, challengeOffer: 'challenges', challengePoster: 'challenges', goals: from === 'progBody' ? 'progBody' : 'progress', prs: 'progress', commit: 'goals', measure: 'progBody', review: 'progress',
      progBody: 'progress', progStrength: 'progress', progShow: 'progress', progCompare: 'progress', progTrophies: 'progress', logToday: from === 'progBody' ? 'progBody' : from === 'progCompare' ? 'progCompare' : from === 'monthly' ? 'monthly' : 'progress', progSite: 'progBody', progLift: from === 'progCompare' ? 'progCompare' : 'progStrength', monthly: from === 'progress' ? 'progress' : 'progBody', progRuns: 'progShow',
      slots: 'food', menu: 'food', shop: from === 'today' ? 'today' : 'food', shopDishes: 'shop', shopHistory: 'shop', sport: 'train', lifts: 'train', myRuns: 'train', roundTimer: 'sport', logRun: 'myRuns', myCombat: 'train', logCombat: 'myCombat', myWods: 'train', logWod: 'myWods', todayWod: 'myWods', addMeal: 'food', plan: 'food', fasting: 'food', targets: targetsFrom,
      waterSettings: 'water', schedule: from, places: from,
    };
    const to = parent[route];
    if (!to) return false;
    setRoute(to);
    return true;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => backRef.current());
    return () => sub.remove();
  }, []);

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: color.black }} />;
  }

  const phase = phaseOf(state, now);
  // Yellow screens need dark status bar icons. Everything else is black.
  const yellowScreen = !skipping && !excusing && !runDone && ['countdown', 'late', 'onway'].includes(phase);
  const idle = phase === 'idle' || phase === 'waiting' || phase === 'later';
  const showTabs = idle && state.onboarded && !setup && (route === 'today' || route === 'settings' || route === 'water' || route === 'progress' || route === 'food');
  const go = (r: Route, back: Route) => {
    setFrom(back);
    setRoute(r);
  };

  const turnOn = () =>
    run(async () => {
      setNotes(await ensurePermissions());
      return scheduleAlarm(state);
    });

  const onToggle = () => (state.alarmAt != null ? run(() => cancelAlarm()) : turnOn());

  // Changing the time or days while the alarm is on moves the alarm right away.
  const onChange = (patch: Partial<State>) => {
    update(patch);
    if (state.alarmAt != null && ('alarmHour' in patch || 'alarmMinute' in patch || 'days' in patch || 'dayTimes' in patch)) {
      run(() => scheduleAlarm({ ...state, ...patch }));
    } else if (state.alarmAt != null && 'snoozeMin' in patch) {
      // Only the ring gap changed: keep the alarm time, rebuild the repeats.
      const next = { ...state, ...patch };
      if (Date.now() < state.alarmAt) run(() => scheduleAlarm(next, state.alarmAt ?? undefined));
      else if (state.dismissedAt == null) void topUpRings(next).catch(() => {});
    }
  };

  const onTest = () =>
    run(async () => {
      setNotes(await ensurePermissions());
      return scheduleAlarm(state, Date.now() + 30_000);
    });

  // Start the countdown first, so it always starts. Then try to schedule the reminders.
  const onDismiss = async () => {
    const dismissedAt = Date.now();
    update({ dismissedAt });
    try {
      await dismissAlarm({ ...state, dismissedAt });
    } catch (e) {
      setError(`Countdown started, but the reminders could not be scheduled: ${message(e)}`);
    }
  };

  // "I'll train later today": move the countdown to a time you pick. Reminders restart from there.
  const setLater = (h: number, m: number) =>
    run(async () => {
      const leaveBy = new Date();
      leaveBy.setHours(h, m, 0, 0);
      if (leaveBy.getTime() < Date.now() + 5 * 60_000) throw new Error('Pick a time later today.');
      const dismissedAt = leaveBy.getTime() - state.countdownMin * 60_000;
      await dismissAlarm({ ...state, dismissedAt });
      setSkipping(false);
      return { dismissedAt, leftHomeAt: null };
    });
  const askLater = () => {
    const d = new Date(Date.now() + 4 * 3_600_000);
    laterPicker.open(Math.min(21, d.getHours()), 0, setLater);
  };
  const laterNow = () => onDismiss();

  // Check-in only counts when you are at the gym (unless the check is switched off in Settings).
  const verifiedCheckIn = async (note?: string) => {
    // Run days ask for one line about the run first.
    if (kindOf(state) === 'run' && note == null) {
      setRunDone(true);
      return;
    }
    if (checking.current) return;
    checking.current = true;
    try {
      const r = await checkAtGym(state);
      if (!r.ok) {
        if (r.noGym) askSaveGym(note);
        else setNotice(r.message);
        return;
      }
      await completeCheckIn(state, r.gymId ?? null, note);
    } catch (e) {
      setError(`Could not check your location: ${message(e)}`);
    } finally {
      checking.current = false;
    }
  };

  // The location check passed (or there is none): start today's visit and check in.
  const completeCheckIn = async (st: State, gymId: string | null, note?: string) => {
    // Arriving at the gym starts today's visit, so Today shows the workout with a Log button.
    if (kindOf(st) === 'gym') {
      const at = Date.now();
      wChange((x) => startVisit(x, at, gymId));
      if (!loggedToday) {
        const mins = planToday && planToday.kind !== 'rest' ? planToday.minutes : 60;
        scheduleLogReminder(at + (mins + 15) * 60_000).catch(() => {});
      }
    }
    setWasRun(kindOf(st) === 'run');
    await run(() => checkIn(st, note));
    setSkipping(false);
    setRunDone(false);
  };

  // A gym day with no gym saved: offer to save this spot as the gym, then check in there.
  const askSaveGym = (note?: string) =>
    Alert.alert(
      'Save this spot as your gym?',
      'No gym is saved, so IRRITATOR cannot check where you are. Save where you are now as your gym and check in?',
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Save and check in', onPress: () => void saveSpotAndCheckIn(note) },
      ],
    );

  const saveSpotAndCheckIn = async (note?: string) => {
    if (checking.current) return;
    checking.current = true;
    try {
      const here = await currentPlace();
      const gym: Gym = { id: newId('g'), label: 'My gym', lat: here.lat, lng: here.lng, travelMin: 20 };
      const patch = { gyms: [gym], activeGymId: gym.id };
      update(patch);
      await completeCheckIn({ ...state, ...patch }, gym.id, note);
    } catch (e) {
      setError(`Could not check your location: ${message(e)}`);
    } finally {
      checking.current = false;
    }
  };

  const excuse = (why: string) =>
    run(async () => {
      setExcusing(false);
      setSkipping(false);
      return excuseToday(state, why);
    });

  const finishSetup = () =>
    run(async () => {
      const patch = await scheduleAlarm(state);
      setSetup(false);
      // New users answer the safety question before anything else.
      if (!food.f.targets.healthAsked) setRoute('safety');
      return { ...patch, onboarded: true };
    });

  let screen;
  switch (phase) {
    case 'ringing':
      screen = <RingingScreen s={state} now={now} onDismiss={onDismiss} />;
      break;
    case 'countdown':
    case 'late':
      screen = skipping ? (
        <TakeoverScreen
          s={state}
          now={now}
          onCheckIn={() => verifiedCheckIn()}
          onExcuse={() => setExcusing(true)}
          onSkip={(why) =>
            run(async () => {
              setSkipping(false);
              return skipToday(state, why);
            })
          }
          onBack={() => setSkipping(false)}
          goalText={goalText}
          onLater={askLater}
        />
      ) : (
        <CountdownScreen
          s={state}
          now={now}
          onCheckIn={() => verifiedCheckIn()}
          onSkip={() => setSkipping(true)}
          onExcuse={() => setExcusing(true)}
          onPickGym={(id) => update({ activeGymId: id })}
          day={plan.saved?.plan.days[new Date(now).getDay()] ?? null}
          onHideGear={update}
          onLater={askLater}
        />
      );
      break;
    case 'onway':
      screen = skipping ? (
        <TakeoverScreen
          s={state}
          now={now}
          onCheckIn={() => verifiedCheckIn()}
          onExcuse={() => setExcusing(true)}
          onSkip={(why) =>
            run(async () => {
              setSkipping(false);
              return skipToday(state, why);
            })
          }
          onBack={() => setSkipping(false)}
          goalText={goalText}
          onLater={askLater}
        />
      ) : (
        <OnWayScreen
          s={state}
          now={now}
          onCheckIn={() => verifiedCheckIn()}
          onSkip={() => setSkipping(true)}
          onExcuse={() => setExcusing(true)}
          onPickGym={(id) => update({ activeGymId: id })}
          day={plan.saved?.plan.days[new Date(now).getDay()] ?? null}
          onHideGear={update}
          onLater={askLater}
        />
      );
      break;
    case 'takeover':
      screen = (
        <TakeoverScreen
          s={state}
          now={now}
          onCheckIn={() => verifiedCheckIn()}
          onExcuse={() => setExcusing(true)}
          onSkip={(why) => run(() => skipToday(state, why))}
          onLater={askLater}
        />
      );
      break;
    case 'cleared':
      screen = <ClearedScreen s={state} wasRun={wasRun} onClose={() => run(() => closeToday())} />;
      break;
    default:
      screen = !state.onboarded || setup ? (
        <OnboardFlow
          s={state}
          onChange={update}
          food={food}
          water={water}
          plan={plan}
          onPermissions={ensurePermissions}
          onBattery={() => run(async () => openBatterySettings())}
          onFinish={finishSetup}
          onStarter={() =>
            run(async () => {
              await ensurePermissions();
              starter.change((x) => ({ ...x, enabled: true }));
              setSetup(false);
              setRoute('today');
              if (!food.f.targets.healthAsked) setRoute('safety');
              return { onboarded: true };
            })
          }
        />
      ) : route === 'trainSetup' ? (
        <TrainSetupScreen api={plan} ctx={planCtx} onBack={() => setRoute(plan.saved ? 'train' : 'settings')} onDone={() => setRoute('train')} />
      ) : route === 'train' ? (
        plan.saved ? <TrainScreen onSport={() => setRoute('sport')} onLifts={() => setRoute('lifts')} onRuns={() => setRoute('myRuns')} onCombat={() => setRoute('myCombat')} onWods={() => setRoute('myWods')} loggedToday={loggedToday} api={plan} s={state} nightHr={hd?.nightHr} weightKg={water.w.weightKg} sex={food.f.targets.sex} weightLog={water.w.weightLog} waist={seriesOf(measures.m, 'waist')} onGoal={(g, only) => { const cur = food.f.targets.goal; if (cur === g || (only && cur !== only)) return null; food.change((x) => ({ ...x, targets: { ...x.targets, goal: g, restKcal: null } })); return cur; }} onApply={update} onBack={() => setRoute('settings')} onEdit={() => setRoute('trainSetup')} onLog={() => setRoute('workout')} onExercise={(n) => { setExName(n); go('exercise', 'train'); }} /> : <TrainSetupScreen api={plan} ctx={planCtx} onBack={() => setRoute('settings')} onDone={() => setRoute('train')} />
      ) : route === 'workout' ? (
        <WorkoutScreen api={workouts} water={water} day={plan.saved?.plan.days[new Date(now).getDay()] ?? null} nextDay={plan.saved?.plan.days[(new Date(now).getDay() + 1) % 7] ?? null} equipment={plan.saved?.input.equipment} avoid={plan.saved?.input.avoid} onBack={() => setRoute('train')} onExercise={(n) => { setExName(n); go('exercise', 'workout'); }} />
      ) : route === 'exercise' ? (
        <ExerciseScreen name={exName} api={workouts} sex={food.f.targets.sex} onBack={() => setRoute(from)} backLabel={from === 'progLift' ? 'Lift' : from === 'workout' ? "Today's workout" : from === 'library' ? 'Exercises' : from === 'prs' ? 'Lift records' : 'Training plan'} />
      ) : route === 'library' ? (
        <ExerciseLibraryScreen onBack={() => setRoute('settings')} onOpen={(n) => { setExName(n); go('exercise', 'library'); }} />
      ) : route === 'updates' ? (
        <UpdateScreen onBack={() => setRoute('settings')} />
      ) : route === 'privacy' ? (
        <PrivacyScreen onBack={() => setRoute('settings')} />
      ) : route === 'backup' ? (
        <BackupScreen onBack={() => setRoute('settings')} workouts={workouts} />
      ) : route === 'starterSettings' ? (
        <StarterSettingsScreen api={starter} onBack={() => setRoute('settings')} onPermissions={ensurePermissions} />
      ) : route === 'today' && starter.st.enabled && idle ? (
        <StarterScreen
          api={starter}
          now={now}
          onWater={() => setRoute('water')}
          onFood={safety.hideFood ? undefined : () => setRoute('food')}
          onGoals={() => setRoute('goals')}
          onHealth={() => setRoute('health')}
          onSettings={() => setRoute('starterSettings')}
        />
      ) : route === 'settings' ? (
        <SettingsScreen
          s={state}
          onChange={update}
          onSchedule={() => go('schedule', 'settings')}
          onPlaces={() => go('places', 'settings')}
          onSetup={() => setSetup(true)}
          onBattery={() => run(async () => openBatterySettings())}
          onBgLeave={toggleBgLeave}
          onPrivacy={() => setRoute('privacy')}
          onHealth={() => setRoute('health')}
          onSafety={() => setRoute('safety')}
          onStarter={() => setRoute('starterSettings')}
          onBackup={() => setRoute('backup')}
          onUpdates={() => setRoute('updates')}
          onTrain={() => setRoute(plan.saved ? 'train' : 'trainSetup')}
          onExercises={() => setRoute('library')}
        />
      ) : route === 'safety' ? (
        <SafetyScreen api={food} first={!food.f.targets.healthAsked} onBack={() => setRoute(food.f.targets.healthAsked ? 'settings' : 'today')} />
      ) : route === 'health' ? (
        <HealthScreen onBack={() => setRoute('settings')} />
      ) : route === 'food' ? (
        <FoodHome
          api={food}
          now={now}
          onSlots={() => setRoute('slots')}
          onMenu={() => setRoute('menu')}
          onShop={() => go('shop', 'food')}
          training={trainingOn}
          loadOn={loadOn}
          onAdd={(id) => {
            setEditMeal(null);
            setAddSlot(id);
            setRoute('addMeal');
          }}
          onEdit={(m) => {
            setEditMeal(m);
            setAddSlot(m.slot ?? null);
            setRoute('addMeal');
          }}
          onFasting={() => setRoute('fasting')}
          onTargets={() => {
            setTargetsFrom('food');
            setRoute('targets');
          }}
          onPlan={() => setRoute('plan')}
          weightKg={water.w.weightKg}
          days={state.days}
          kinds={state.kinds}
        />
      ) : route === 'goals' ? (
        <GoalsScreen
          s={state}
          water={water.w}
          targets={food.f.targets}
          now={now}
          units={bodyPrefs.p.units}
          onBack={() => setRoute('progress')}
          onTargets={() => {
            setTargetsFrom('goals');
            setRoute('targets');
          }}
          onWater={() => setRoute('waterSettings')}
          onCommit={() => setRoute('commit')}
          onTrain={() => setRoute(plan.saved ? 'train' : 'trainSetup')}
        />
      ) : route === 'commit' ? (
        <CommitScreen
          targets={food.f.targets}
          water={water.w}
          now={now}
          units={bodyPrefs.p.units}
          onBack={() => setRoute('goals')}
          onCommit={() => food.change((x) => ({ ...x, targets: { ...x.targets, commit: x.targets.goalKg == null ? null : { at: Date.now(), goalKg: x.targets.goalKg } } }))}
          onUndo={() => food.change((x) => ({ ...x, targets: { ...x.targets, commit: null } }))}
        />
      ) : route === 'shop' ? (
        <ShopScreen ctx={shopCtx} shop={shop} onBack={() => setRoute(from === 'today' ? 'today' : 'food')} onDishes={(m) => { setShopMonth(m); setRoute('shopDishes'); }} onHistory={() => setRoute('shopHistory')} />
      ) : route === 'shopDishes' ? (
        <ShopDishesScreen ctx={shopCtx} shop={shop} month={shopMonth} onBack={() => setRoute('shop')} />
      ) : route === 'shopHistory' ? (
        <ShopHistoryScreen shop={shop} onBack={() => setRoute('shop')} />
      ) : route === 'menu' ? (
        <MenuScreen api={food} onBack={() => setRoute('food')} />
      ) : route === 'slots' ? (
        <SlotsScreen api={food} onBack={() => setRoute('food')} />
      ) : route === 'addMeal' ? (
        <AddToSlotScreen key={`${editMeal?.id ?? 'new'}-${addSlot ?? ''}`} api={food} initial={editMeal} slotId={addSlot} onDone={() => setRoute('food')} />
      ) : route === 'sport' ? (
        <SportScreen onTimer={() => setRoute('roundTimer')} api={plan} prs={workouts.w.prs} onBack={() => setRoute('train')} />
      ) : route === 'myWods' ? (
        <MyWodsScreen onBack={() => setRoute('train')} onLog={() => { setWodPre(null); setRoute('logWod'); }} onToday={loadSport().profile?.cf?.ownProgramming ? () => setRoute('todayWod') : undefined} />
      ) : route === 'todayWod' ? (
        <TodayWodScreen api={plan} onBack={() => setRoute('myWods')} onLog={(w) => { setWodPre(w); setRoute('logWod'); }} />
      ) : route === 'logWod' ? (
        <LogWodScreen prefill={wodPre} onBack={() => setRoute('myWods')} onSaved={() => setRoute('myWods')} />
      ) : route === 'myCombat' ? (
        <MyCombatScreen onBack={() => setRoute('train')} onLog={() => setRoute('logCombat')} onTimer={() => setRoute('roundTimer')} />
      ) : route === 'logCombat' ? (
        <LogCombatScreen onBack={() => setRoute('myCombat')} onSaved={() => setRoute('myCombat')} />
      ) : route === 'roundTimer' ? (
        <RoundTimerScreen onBack={() => setRoute('sport')} />
      ) : route === 'myRuns' ? (
        <MyRunsScreen onBack={() => setRoute('train')} onLog={() => setRoute('logRun')} />
      ) : route === 'logRun' ? (
        <LogRunScreen onBack={() => setRoute('myRuns')} onSaved={() => setRoute('myRuns')} />
      ) : route === 'lifts' ? (
        <LiftsScreen api={plan} prs={workouts.w.prs} onBack={() => setRoute('train')} />
      ) : route === 'plan' ? (
        <PlanScreen
          api={food}
          now={now}
          weightKg={water.w.weightKg}
          days={state.days}
          kinds={state.kinds}
          loadOn={loadOn}
          onBack={() => setRoute('food')}
          onAdd={() => {
            setEditMeal(null);
            setAddSlot(null);
            setRoute('addMeal');
          }}
        />
      ) : route === 'targets' ? (
        <TargetsScreen api={food} weightKg={water.w.weightKg} onBack={() => setRoute(targetsFrom)} backLabel={targetsFrom === 'goals' ? 'Goals' : targetsFrom === 'progBody' ? 'Body' : 'Food'} />
      ) : route === 'fasting' ? (
        <FastingScreen api={food} onBack={() => setRoute('food')} />
      ) : route === 'measure' ? (
        <MeasureScreen api={measures} onBack={() => setRoute('progBody')} />
      ) : route === 'review' ? (
        <ReviewScreen
          onBack={() => setRoute('progress')}
          r={weekReview({
            now,
            history: state.history,
            days: state.days,
            streak: state.streak,
            waterTotalOn: (ts) => water.w.drinks.filter((d) => ymd(d.t) === ymd(ts)).reduce((a, d) => a + d.ml, 0),
            waterGoalOn: (ts) => goalOf(water.w, ts),
            kcalOn: (ts) => food.f.meals.filter((m) => ymd(m.t) === ymd(ts)).reduce((a, m) => a + m.kcal, 0),
            kcalTargetOn: (ts) => targetFor(food.f.targets, water.w.weightKg, dayTypeOf(state.days, state.kinds, ts), loadOn(ts)).kcal,
            weightLog: safety.hideWeight ? [] : water.w.weightLog,
            foodOff: safety.hideFood,
            sleepOn: (ts) => hd?.nights[ymd(ts)] ?? null,
          })}
        />
      ) : route === 'progress' ? (
        <ProgressHome
          s={state}
          water={water.w}
          targets={food.f.targets}
          workouts={workouts.w}
          measures={measures}
          now={now}
          units={bodyPrefs.p.units}
          strip={<>{monthlyStrip('progress')}{chs.c.active ? <ChallengeCard c={chs.c} offer={null} dayOffer={null} inp={chInput} now={now} onMain={() => go('challenges', 'progress')} onDay={() => {}} /> : null}</>}
          onOpen={(k: Section) => setRoute(k === 'body' ? 'progBody' : k === 'strength' ? 'progStrength' : k === 'show' ? 'progShow' : k === 'compare' ? 'progCompare' : 'progTrophies')}
          onTrophies={() => setRoute('progTrophies')}
        />
      ) : (route === 'progShow' || route === 'progStrength' || route === 'progTrophies') ? (
        <ProgressScreen
          section={route === 'progShow' ? 'show' : route === 'progStrength' ? 'strength' : 'trophies'}
          extra={route === 'progStrength' ? <StrengthExtra workouts={workouts.w} now={now} units={units} onLift={(n) => { setLiftSel(n); go('progLift', 'progStrength'); }} /> : route === 'progShow' ? <ShowExtra meals={food.f.meals} hideFood={safety.hideFood} history={state.history} now={now} onRuns={() => setRoute('progRuns')} /> : undefined}
          onBack={() => setRoute('progress')}
          workouts={workouts.w}
          s={state}
          water={water.w}
          now={now}
          targets={food.f.targets}
          onReview={() => setRoute('review')}
          onGoals={() => setRoute('goals')}
          onMeasure={() => setRoute('measure')}
          onRecords={() => setRoute('prs')}
          badges={CH.earnedIds(chs.c).length}
          challengeStrip={chs.c.active ? <ChallengeCard c={chs.c} offer={null} dayOffer={null} inp={chInput} now={now} onMain={() => go('challenges', 'progress')} onDay={() => {}} /> : null}
          badgeCase={<TrophyCase c={chs.c} onShare={(d) => { setPoster(d); go('challengePoster', 'challenges'); }} />}
          onChallenges={() => go('challenges', 'progress')}
          onLogWeight={(kg) => water.change((x) => setWeight(x, kg))}
          onApply={(delta) =>
            food.change((f) => {
              const rest = f.targets.restKcal ?? suggestedRestKcal(f.targets.goal, water.w.weightKg, f.targets);
              return { ...f, targets: { ...f.targets, restKcal: delta ? rest + delta : f.targets.restKcal, lastAdjust: Date.now() } };
            })
          }
        />
      ) : route === 'progBody' ? (
        <BodyScreen
          water={water.w}
          targets={food.f.targets}
          measures={measures}
          now={now}
          onBack={() => setRoute('progress')}
          onLog={() => go('logToday', 'progBody')}
          onGoals={() => go('goals', 'progBody')}
          onSite={(site) => { setSiteSel(site); go('progSite', 'progBody'); }}
          units={units}
          monthly={monthlyStrip('progBody')}
          onTargets={() => { setTargetsFrom('progBody'); setRoute('targets'); }}
          weightCard={<WeightCard water={water.w} targets={food.f.targets} now={now} onLogWeight={(kg) => water.change((x) => setWeight(x, kg))} onApply={(delta) => food.change((f) => { const rest = f.targets.restKcal ?? suggestedRestKcal(f.targets.goal, water.w.weightKg, f.targets); return { ...f, targets: { ...f.targets, restKcal: delta ? rest + delta : f.targets.restKcal, lastAdjust: Date.now() } }; })} />}
        />
      ) : route === 'progCompare' ? (
        <CompareScreen water={water.w} targets={food.f.targets} measures={measures} workouts={workouts.w} now={now} units={units} onBack={() => setRoute('progress')} onLog={() => go('logToday', 'progCompare')} />
      ) : route === 'logToday' ? (
        <LogTodayScreen water={water.w} measures={measures} hideWeight={safety.hideWeight} now={now} units={units} prefs={bodyPrefs} onSaveWeight={(kg, t) => water.change((x) => putWeight(x, kg, t))} onBack={() => setRoute(from === 'progCompare' ? 'progCompare' : from === 'progBody' ? 'progBody' : from === 'monthly' ? 'monthly' : 'progress')} />
      ) : route === 'progSite' ? (
        <SiteScreen site={siteSel} water={water.w} measures={measures} units={units} targets={food.f.targets} onBack={() => setRoute('progBody')} onLog={() => go('logToday', 'progBody')} onPutWeight={(kg, t) => water.change((x) => putWeight(x, kg, t))} onRemoveWeight={(t) => water.change((x) => removeWeight(x, t))} />
      ) : route === 'progLift' ? (
        <LiftScreen name={liftSel} workouts={workouts.w} units={units} onBack={() => setRoute(from === 'progCompare' ? 'progCompare' : 'progStrength')} onExercise={() => { setExName(liftSel); go('exercise', 'progLift'); }} />
      ) : route === 'monthly' ? (
        <MonthlyScreen water={water.w} targets={food.f.targets} measures={measures} prefs={bodyPrefs} units={units} now={now} onBack={() => setRoute(from === 'progress' ? 'progress' : 'progBody')} onLog={() => go('logToday', 'monthly')} />
      ) : route === 'progRuns' ? (
        <RunsScreen history={state.history} now={now} onBack={() => setRoute('progShow')} />
      ) : route === 'challengeOffer' && offerPick ? (
        <OfferScreen
          offer={offerPick}
          onBack={() => setRoute(from === 'challenges' ? 'challenges' : 'today')}
          onAccept={() => { chs.change((x) => CH.accept(x, offerPick)); setRoute('challenges'); }}
          onKeep={() => { chs.change((x) => (offerPick.kind === 'DAY' ? CH.declineDay(x, Date.now()) : CH.decline(x, Date.now()))); setRoute('today'); }}
          onPick={() => setRoute('challenges')}
        />
      ) : route === 'challengePoster' && poster ? (
        <PosterScreen d={poster} inp={chInput} onBack={() => setRoute('challenges')} />
      ) : route === 'challenges' ? (
        <ChallengesScreen
          c={chs.c}
          inp={chInput}
          now={now}
          offer={chOffer}
          backLabel={from === 'progress' ? 'Progress' : 'Today'}
          onBack={() => setRoute(from === 'progress' ? 'progress' : 'today')}
          onOpen={(o) => { setOfferPick(o); go('challengeOffer', 'challenges'); }}
          onDrop={() => chs.change(CH.dropActive)}
          onDropDay={() => chs.change(CH.dropDay)}
          onShare={(d) => { setPoster(d); go('challengePoster', 'challenges'); }}
          onPause={(p) => chs.change((x) => CH.setPaused(x, p))}
        />
      ) : route === 'prs' ? (
        <PRWallScreen prs={workouts.w.prs} now={now} onBack={() => setRoute('progress')} onExercise={(n) => { setExName(n); go('exercise', 'prs'); }} />
      ) : route === 'water' ? (
        <WaterScreen api={water} now={now} onSettings={() => setRoute('waterSettings')} />
      ) : route === 'waterSettings' ? (
        <WaterSettingsScreen api={water} onBack={() => setRoute('water')} />
      ) : route === 'schedule' ? (
        <ScheduleScreen s={state} onChange={onChange} onBack={() => setRoute(from)} backLabel={from === 'today' ? 'Today' : 'Settings'} />
      ) : route === 'places' ? (
        <PlacesScreen s={state} onChange={update} onBack={() => setRoute(from)} backLabel={from === 'today' ? 'Today' : 'Settings'} />
      ) : (
        <TodayScreen
          s={state}
          now={now}
          notes={notes}
          onToggle={onToggle}
          onTest={onTest}
          onSchedule={() => go('schedule', 'today')}
          onPlaces={() => go('places', 'today')}
          onLaterChange={askLater}
          onLaterNow={laterNow}
          food={safety.hideFood ? undefined : { eaten: foodToday.kcal, target: foodTarget.kcal, day: foodDay }}
          onFood={() => setRoute('food')}
          shopDue={safety.hideFood || safety.noSuggest || !food.f.prefs.setUp ? null : shopDue(shop.store, now)}
          onShop={() => go('shop', 'today')}
          safetyPrompt={!food.f.targets.healthAsked}
          onSafety={() => setRoute('safety')}
          sleep={sleepCard(state, now, lastNight ?? null)}
          gymNow={gymNow}
          onLog={() => setRoute('workout')}
          burned={hd?.activeKcal ?? null}
          water={{ text: `${mlText(totalOf(water.w, now))} of ${mlText(goalOf(water.w, now))}`, pct: (totalOf(water.w, now) / Math.max(1, goalOf(water.w, now))) * 100 }}
          onWater={() => setRoute('water')}
          train={loggedToday ? null : todayOf(plan.saved?.plan, now)}
          onTrain={() => setRoute('train')}
          focus={todayFocus}
          gymPct={loggedToday ? 100 : gymNow ? pctOf(gymNow.done, gymNow.total) : 0}
          challenge={
            <ChallengeCard
              c={chs.c}
              offer={chOffer}
              dayOffer={chDayOffer}
              inp={chInput}
              now={now}
              onMain={() => (chs.c.active || !chOffer ? go('challenges', 'today') : (setOfferPick(chOffer), go('challengeOffer', 'today')))}
              onDay={(o) => (o ? (setOfferPick(o), go('challengeOffer', 'today')) : go('challenges', 'today'))}
            />
          }
        />
      );
  }

  const working = ['countdown', 'late', 'onway', 'takeover'].includes(phase);
  if (working && excusing) screen = <ExcuseScreen onExcuse={excuse} onBack={() => setExcusing(false)} />;
  else if (working && runDone) screen = <RunDoneScreen
      onSave={(note) => verifiedCheckIn(note)}
      onBack={() => setRunDone(false)}
      onFind={async () => {
        const r = await findRecentRun();
        return 'run' in r ? { summary: runSummary(r.run) } : r;
      }}
    />;

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <StatusBar style={yellowScreen ? 'dark' : 'light'} />
      <View style={{ flex: 1 }}>
        <FadeIn key={`${phase}-${skipping}-${excusing}-${runDone}-${route}-${setup || !state.onboarded}`}>{screen}</FadeIn>
      </View>
      {showTabs ? <TabBar active={route === 'food' || route === 'water' ? 'today' : (route as 'today' | 'progress' | 'settings')} onTab={(r) => setRoute(r)} /> : null}
      {error || notice ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss error"
          onPress={() => {
            setError(null);
            setNotice(null);
          }}
          style={{
            position: 'absolute',
            left: 16,
            right: 16,
            top: topInset,
            backgroundColor: color.surface2,
            borderWidth: 1.5,
            borderColor: color.yellow,
            borderRadius: 18,
            padding: 16,
          }}
        >
          <Text style={{ fontFamily: font.semibold, fontSize: 15, lineHeight: 21, color: color.text }}>
            {error ?? notice}
          </Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, color: color.text2, marginTop: 6 }}>
            {error ? 'Tap to dismiss. Send this message to Claude.' : 'Tap to dismiss.'}
          </Text>
        </Pressable>
      ) : null}
      {laterPicker.sheet}
      <ChallengeDone d={chDone} onClose={() => setChDone(null)} onShare={(d) => { setChDone(null); setPoster(d); go('challengePoster', 'challenges'); }} />
      <BadgePopup ids={freshBadges} onClose={() => update({ badgesSeen: earnedNow })} />
    </View>
  );
}
