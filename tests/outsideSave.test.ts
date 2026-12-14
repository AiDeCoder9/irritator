import assert from 'node:assert/strict';
import { announceOutsideSave, onOutsideSave, STATE_KEY } from '../src/outsideSave';

// A stand-in for the phone's storage and the open app's copy of it, kept the way App.tsx keeps them:
// the app loads once, and each change saves { ...its copy, ...patch }.
type S = { checkedInAt: number | null; streak: number; reason: string };
function scene(appListens: boolean) {
  let disk: S = { checkedInAt: null, streak: 3, reason: '' };
  let app: S = { ...disk };
  const stop = appListens ? onOutsideSave<S>(STATE_KEY, (s) => (app = s)) : () => {};
  // The background geofence task checks you in while the app is open in the background.
  disk = { ...disk, checkedInAt: 1_000, streak: 4 };
  announceOutsideSave(STATE_KEY, disk);
  // The app's next change of its own, saved the way App.tsx's update does.
  app = { ...app, reason: 'get strong' };
  disk = app;
  stop();
  return disk;
}

// Without listening, the app writes its old copy back and the check-in is gone. This is the bug.
const lost = scene(false);
assert.equal(lost.checkedInAt, null);
assert.equal(lost.streak, 3);

// Listening, as App.tsx and useWorkouts now do, the check-in survives the app's next save.
const kept = scene(true);
assert.equal(kept.checkedInAt, 1_000, 'background check-in kept');
assert.equal(kept.streak, 4, 'streak from the check-in kept');
assert.equal(kept.reason, 'get strong', 'the app change is saved too');

// Stopping a listener means it hears nothing more.
let heard = 0;
const stop = onOutsideSave<number>('x', () => heard++);
announceOutsideSave('x', 1);
stop();
announceOutsideSave('x', 2);
assert.equal(heard, 1);
console.log('outsideSave ok');
