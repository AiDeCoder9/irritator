import type { Muscle } from './figure/mannequin';
import { libraryGroups, libraryInfo } from './planCore';
import { FIGURE_FOR } from './figure/figureMap';

export type Mistake = { wrong: string; fix: string };
export type Info = {
  /** Id of the matching demo clip, when there is one (see figure/figureMap.ts). */
  figure?: string;
  primary: Muscle[];
  secondary: Muscle[];
  steps: string[];
  mistakes: Mistake[];
  /** True when this is the generic guide for the muscle group, not this exercise. */
  generic: boolean;
};

type Entry = Omit<Info, 'generic'>;
const m = (wrong: string, fix: string): Mistake => ({ wrong, fix });

export type GroupName = 'chest' | 'back' | 'shoulders' | 'rearDelts' | 'biceps' | 'triceps' | 'forearms' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'abs' | 'obliques' | 'lowerBack' | 'traps';

const GROUP_MUSCLES: Record<GroupName, { primary: Muscle[]; secondary: Muscle[] }> = {
  chest: { primary: ['chest'], secondary: ['frontDelt', 'triceps'] },
  back: { primary: ['lats'], secondary: ['biceps', 'rearDelt', 'traps'] },
  shoulders: { primary: ['frontDelt', 'sideDelt'], secondary: ['triceps', 'traps'] },
  rearDelts: { primary: ['rearDelt'], secondary: ['traps', 'lats'] },
  biceps: { primary: ['biceps'], secondary: ['forearm'] },
  triceps: { primary: ['triceps'], secondary: ['frontDelt'] },
  forearms: { primary: ['forearm'], secondary: ['biceps'] },
  quads: { primary: ['quads'], secondary: ['glutes', 'calves'] },
  hamstrings: { primary: ['hamstrings'], secondary: ['glutes', 'lowerBack'] },
  glutes: { primary: ['glutes'], secondary: ['hamstrings'] },
  calves: { primary: ['calves'], secondary: [] },
  abs: { primary: ['abs'], secondary: ['obliques'] },
  obliques: { primary: ['obliques'], secondary: ['abs'] },
  lowerBack: { primary: ['lowerBack'], secondary: ['glutes', 'hamstrings'] },
  traps: { primary: ['traps'], secondary: ['forearm'] },
};

const GENERIC: Record<GroupName, { steps: string[]; mistakes: Mistake[] }> = {
  chest: {
    steps: ['Set your shoulders back and down, chest up.', 'Lower under control until you feel a stretch across the chest.', 'Press up without letting the shoulders roll forward.'],
    mistakes: [m('Shoulders roll forward', 'Keep them back and down the whole set'), m('Bouncing out of the bottom', 'Pause for a beat and lift smoothly'), m('Weight too heavy to control', 'Drop the load until every rep looks the same')],
  },
  back: {
    steps: ['Start by pulling the shoulder blades down and back.', 'Lead with the elbows, not the hands.', 'Lower slowly until the arms are straight.'],
    mistakes: [m('Pulling with the arms only', 'Think elbows to the back pockets'), m('Swinging the body', 'Brace your belly and keep the torso still'), m('Shrugging up to the ears', 'Keep the shoulders down')],
  },
  shoulders: {
    steps: ['Stand or sit tall with ribs down.', 'Lift without shrugging the shoulders.', 'Lower slowly, taking about two seconds.'],
    mistakes: [m('Leaning back to cheat the weight up', 'Squeeze your glutes and keep ribs down'), m('Shrugging toward the ears', 'Keep the neck long'), m('Going too heavy', 'Light weight with control builds more')],
  },
  rearDelts: {
    steps: ['Hinge or lean so the arms hang under your shoulders.', 'Open the arms out, leading with the elbows.', 'Lower under control.'],
    mistakes: [m('Using momentum from the back', 'Hold the torso still'), m('Shrugging the traps', 'Keep the shoulders down'), m('Weight too heavy', 'Pick a light weight and slow reps')],
  },
  biceps: {
    steps: ['Stand tall with the elbows by your sides.', 'Curl up without moving the elbows forward.', 'Lower slowly until the arm is nearly straight.'],
    mistakes: [m('Swinging the body', 'Brace the belly and keep the back still'), m('Elbows drifting forward', 'Pin them to your sides'), m('Dropping the weight fast', 'Take two to three seconds lowering')],
  },
  triceps: {
    steps: ['Keep the elbows still and close to the body or head.', 'Straighten the arms fully without locking hard.', 'Lower slowly to a stretch.'],
    mistakes: [m('Elbows flaring out', 'Keep them pointed forward'), m('Using the shoulders to push', 'Move only at the elbow'), m('Cutting the stretch short', 'Lower until you feel the stretch')],
  },
  forearms: {
    steps: ['Rest the forearm so only the wrist moves.', 'Move through the full range, slowly.', 'Keep the grip relaxed between reps.'],
    mistakes: [m('Using a heavy weight and short reps', 'Go light and use the full range'), m('Bouncing at the bottom', 'Pause briefly at each end'), m('Holding your breath', 'Breathe out as you lift')],
  },
  quads: {
    steps: ['Feet flat, knees tracking over the toes.', 'Lower with control until the thighs are about parallel, or as far as is comfortable.', 'Push through the whole foot to stand.'],
    mistakes: [m('Knees caving in', 'Push the knees out over your toes'), m('Heels lifting', 'Keep your weight over the middle of the foot'), m('Dropping fast and bouncing', 'Lower for two seconds and drive up')],
  },
  hamstrings: {
    steps: ['Soften the knees and push the hips back.', 'Keep the back long and flat as you lower.', 'Stand up by driving the hips forward.'],
    mistakes: [m('Rounding the back', 'Keep the chest proud and stop when the back would round'), m('Bending the knees too much', 'Keep a small bend and push the hips back'), m('Leaning back at the top', 'Finish standing tall, glutes squeezed')],
  },
  glutes: {
    steps: ['Plant the feet and brace your belly.', 'Drive through the heels and squeeze the glutes at the top.', 'Lower slowly.'],
    mistakes: [m('Arching the lower back at the top', 'Tuck the ribs down and squeeze the glutes'), m('Pushing through the toes', 'Drive through the heels'), m('Rushing the reps', 'Pause one second at the top')],
  },
  calves: {
    steps: ['Stand tall on the balls of the feet.', 'Rise as high as you can, pause, then lower slowly.', 'Go all the way down for a full stretch.'],
    mistakes: [m('Bouncing', 'Pause at the top and at the bottom'), m('Short range', 'Full stretch down, full rise up'), m('Rolling onto the outside of the feet', 'Keep the weight under the big toe')],
  },
  abs: {
    steps: ['Brace the belly as if about to be poked.', 'Keep the lower back gently pressed down or neutral.', 'Move slowly, no swinging.'],
    mistakes: [m('Pulling on the neck', 'Look up and keep the chin off the chest'), m('Lower back arching', 'Ribs down, belly braced'), m('Going too fast', 'Slow reps with a squeeze')],
  },
  obliques: {
    steps: ['Brace the belly and stay tall.', 'Rotate or hold from the middle of the body, not the arms.', 'Move under control.'],
    mistakes: [m('Using the arms to swing', 'Rotate from the ribs'), m('Sagging hips in a side hold', 'Lift the hips until the body is straight'), m('Holding your breath', 'Breathe slowly')],
  },
  lowerBack: {
    steps: ['Move slowly and stay within a comfortable range.', 'Lift only until the body is in a straight line.', 'Breathe and stop if you feel pinching pain.'],
    mistakes: [m('Over-arching at the top', 'Stop when the body is straight'), m('Jerking up fast', 'Lift smoothly in two seconds'), m('Pushing through pain', 'Stop and ask a doctor or trainer')],
  },
  traps: {
    steps: ['Stand tall with the arms straight.', 'Lift the shoulders straight up toward the ears and pause.', 'Lower slowly.'],
    mistakes: [m('Rolling the shoulders', 'Move straight up and down'), m('Bending the elbows', 'Keep the arms straight'), m('Jerking the weight', 'Lift smoothly and pause at the top')],
  },
};

const E: Record<string, Entry> = {
  'Back squat': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'lowerBack', 'abs'],
    steps: ['Set the bar on your upper back, hands just outside the shoulders, elbows down.', 'Unrack, step back and set your feet a little wider than the hips, toes slightly out.', 'Take a big breath into the belly and brace, then sit down and back with the knees following the toes.', 'Go to at least thigh parallel, then drive up through the whole foot keeping the chest up.'],
    mistakes: [m('Knees caving in', 'Push the knees out over the toes'), m('Hips shooting up first', 'Think chest up and push the floor away'), m('Losing the brace at the bottom', 'Breathe in and brace before every rep'), m('Cutting depth when it gets heavy', 'Lower the weight and keep the same depth')],
  },
  'Front squat': {
    primary: ['quads'], secondary: ['glutes', 'abs', 'lowerBack'],
    steps: ['Rest the bar on the front of the shoulders with elbows high, in a clean grip or arms crossed.', 'Feet shoulder width, brace, and sit straight down between the hips.', 'Keep the elbows high and the chest tall all the way down.', 'Stand up by driving the elbows up.'],
    mistakes: [m('Elbows dropping', 'Lead the stand with the elbows up'), m('Rounding the upper back', 'Lighten the bar and keep the chest tall'), m('Heels lifting', 'Keep the whole foot on the floor')],
  },
  'Deadlift': {
    primary: ['hamstrings', 'glutes', 'lowerBack'], secondary: ['quads', 'traps', 'forearm', 'lats'],
    steps: ['Stand with the bar over mid-foot, feet hip width.', 'Hinge down and grip just outside the legs. Pull the slack out of the bar and bring the chest up.', 'Brace, push the floor away, and keep the bar against your legs.', 'Stand tall at the top with the hips and knees locked, then lower with control.'],
    mistakes: [m('Rounding the lower back', 'Brace harder, lighten the bar, and keep the chest up'), m('Bar drifting away from the body', 'Drag the bar up the legs'), m('Yanking the bar off the floor', 'Take the slack out first, then push'), m('Hips shooting up first', 'Push the floor away with the legs')],
  },
  'Sumo deadlift': {
    primary: ['glutes', 'quads', 'hamstrings'], secondary: ['lowerBack', 'traps', 'forearm'],
    steps: ['Stand wide with the toes out and the shins close to the bar.', 'Grip inside the knees, chest up, push the knees out over the toes.', 'Brace, take the slack out, and push the floor apart as you stand.', 'Lock out the hips and lower with control.'],
    mistakes: [m('Knees caving in', 'Push them out over the toes'), m('Hips too low and the lift turns into a squat', 'Start with the hips just above the knees'), m('Bar away from the legs', 'Keep it dragging up the legs')],
  },
  'Trap bar deadlift': {
    primary: ['quads', 'glutes', 'hamstrings'], secondary: ['lowerBack', 'traps', 'forearm'],
    steps: ['Stand inside the bar with the feet hip width and grip the handles.', 'Sit the hips back, chest up, and brace.', 'Push the floor away until you stand tall.', 'Lower with control and reset each rep.'],
    mistakes: [m('Squatting it too deep', 'Start with the hips higher than in a squat'), m('Rounding the back', 'Brace and keep the chest up'), m('Leaning back at the top', 'Stand tall, no further')],
  },
  'Overhead press': {
    primary: ['frontDelt', 'sideDelt', 'triceps'], secondary: ['traps', 'abs'],
    steps: ['Hold the bar on the front of the shoulders, grip just outside the shoulders, elbows slightly in front of the bar.', 'Squeeze the glutes and brace the belly.', 'Press straight up, moving the head back then through as the bar passes the face.', 'Lock out over the middle of the foot and lower to the shoulders.'],
    mistakes: [m('Leaning back and turning it into a bench press', 'Squeeze the glutes and keep the ribs down'), m('Bar looping out in front', 'Press the bar straight up past the face'), m('Not locking out', 'Finish with the biceps by the ears')],
  },
  'Close-grip bench press': {
    primary: ['triceps', 'chest'], secondary: ['frontDelt'],
    steps: ['Lie as for a bench press and grip about shoulder width, not narrower.', 'Unrack with straight arms and lower the bar to the lower chest, elbows tucked.', 'Press back up, keeping the wrists straight over the elbows.'],
    mistakes: [m('Hands too narrow, wrists bent', 'Grip about shoulder width'), m('Elbows flaring', 'Keep them tucked'), m('Bouncing off the chest', 'Touch and press')],
  },
  'Pendlay row': {
    primary: ['lats', 'traps'], secondary: ['rearDelt', 'biceps', 'lowerBack'],
    steps: ['Stand with the bar over mid-foot and hinge until the back is nearly flat to the floor.', 'Grip just outside the legs and brace.', 'Pull the bar explosively to the lower chest.', 'Return it to the floor and reset every rep.'],
    mistakes: [m('Standing up as you pull', 'Keep the torso angle fixed'), m('Rounded back', 'Lighten the weight and brace'), m('Swinging the bar', 'Reset on the floor each rep')],
  },
  'Bench press': {
    figure: 'bench-press', primary: ['chest'], secondary: ['triceps', 'frontDelt'],
    steps: ['Lie with your eyes under the bar, feet flat, shoulder blades pinched together.', 'Grip a little wider than your shoulders and unrack with straight arms.', 'Lower the bar to the middle of your chest, elbows about 45 degrees from the body.', 'Press up and slightly back until the arms are straight.'],
    mistakes: [m('Bouncing the bar off the chest', 'Touch lightly, pause, then press'), m('Elbows flared at 90 degrees', 'Tuck them to about 45 degrees to spare the shoulders'), m('Hips and shoulders lifting off the bench', 'Keep the glutes and upper back on the bench'), m('Wrists bent back', 'Stack the wrist over the forearm with the bar low in the palm'), m('Lifting alone with heavy weight', 'Use the safety arms or a spotter')],
  },
  'Push-ups': {
    figure: 'push-up', primary: ['chest'], secondary: ['triceps', 'frontDelt', 'abs'],
    steps: ['Hands a little wider than the shoulders, body in one straight line.', 'Brace your belly and squeeze the glutes.', 'Lower until the chest is a fist away from the floor, elbows about 45 degrees.', 'Push the floor away until the arms are straight.'],
    mistakes: [m('Hips sagging', 'Squeeze the glutes and belly as in a plank'), m('Hips piking up', 'Keep a straight line from head to heels'), m('Elbows flaring wide', 'Point them back at about 45 degrees'), m('Half reps', 'Go down until the chest nearly touches the floor, or use an incline'), m('Head dropping forward', 'Look at a spot just ahead of your hands')],
  },
  'Pull-ups or assisted pull-ups': {
    figure: 'pull-up', primary: ['lats'], secondary: ['biceps', 'rearDelt', 'traps', 'forearm'],
    steps: ['Grip just wider than the shoulders and hang with the shoulders pulled down.', 'Pull the elbows toward your ribs until the chin passes the bar.', 'Lower slowly until the arms are straight.'],
    mistakes: [m('Swinging or kicking', 'Cross the ankles and brace the belly'), m('Half range at the bottom', 'Start each rep from straight arms'), m('Shrugging toward the ears', 'Pull the shoulder blades down first'), m('Cranking the neck over the bar', 'Keep the chin neutral and lead with the chest')],
  },
  'T-bar or barbell row': {
    figure: 'bent-over-row', primary: ['lats', 'traps', 'rearDelt'], secondary: ['biceps', 'lowerBack', 'forearm'],
    steps: ['Hinge until the torso is about 45 degrees, back flat, knees soft.', 'Pull the bar toward your belly button, elbows close to the body.', 'Squeeze the shoulder blades, then lower with control.'],
    mistakes: [m('Rounding the lower back', 'Keep the chest proud and lighten the weight'), m('Standing up as you pull', 'Hold the torso angle fixed'), m('Jerking the weight', 'Pull smoothly and pause at the top'), m('Looking up and straining the neck', 'Look at the floor a few feet ahead')],
  },
  'Biceps curl': {
    figure: 'biceps-curl', primary: ['biceps'], secondary: ['forearm', 'frontDelt'],
    steps: ['Stand tall with a dumbbell in each hand, elbows at your sides.', 'Curl up, turning the palm toward the shoulder.', 'Squeeze at the top, then lower in about two seconds.'],
    mistakes: [m('Swinging the body', 'Brace the belly and keep the back still'), m('Elbows drifting forward', 'Pin the elbows to your sides'), m('Dropping the weight fast', 'Lower for two to three seconds'), m('Wrists curling in', 'Keep the wrist in line with the forearm')],
  },
  Plank: {
    figure: 'high-plank', primary: ['abs'], secondary: ['obliques', 'frontDelt', 'glutes', 'quads'],
    steps: ['Hands under the shoulders, body in a straight line.', 'Squeeze the glutes, brace the belly, push the floor away.', 'Breathe steadily and hold.'],
    mistakes: [m('Hips sagging', 'Squeeze the glutes and tuck the ribs down'), m('Hips too high', 'Lower them until the body is one line'), m('Holding your breath', 'Breathe slowly in and out'), m('Looking forward', 'Look at the floor between the hands')],
  },
  'Forearm plank': {
    figure: 'plank', primary: ['abs'], secondary: ['obliques', 'frontDelt', 'glutes', 'quads'],
    steps: ['Elbows under the shoulders, forearms flat.', 'Squeeze the glutes, brace the belly, push the floor away.', 'Breathe steadily and hold.'],
    mistakes: [m('Hips sagging', 'Squeeze the glutes and tuck the ribs down'), m('Shoulders sinking toward the ears', 'Push the floor away'), m('Holding your breath', 'Breathe slowly'), m('Stopping when form breaks', 'End the set when the hips drop, then rest')],
  },
  'Split squat': {
    figure: 'lunge', primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves'],
    steps: ['Take a long step forward, back heel lifted, torso tall.', 'Lower the back knee straight down toward the floor.', 'Push through the front heel to stand.'],
    mistakes: [m('Front knee caving in', 'Push it out over the toes'), m('Leaning far forward', 'Keep the chest tall'), m('Stance too short', 'Step far enough that the front shin stays near vertical'), m('Balance wobble', 'Hold a wall or rail, then let go as you get stronger')],
  },
  'Goblet squat': {
    primary: ['quads', 'glutes'], secondary: ['abs', 'lowerBack'],
    steps: ['Hold one dumbbell at your chest, feet shoulder width, toes slightly out.', 'Sit down between the knees, chest tall.', 'Push through the whole foot to stand.'],
    mistakes: [m('Heels lifting', 'Keep the weight over the middle of the foot'), m('Knees caving in', 'Push them out over the toes'), m('Chest folding forward', 'Hold the weight close and stay tall'), m('Cutting depth short', 'Go as deep as you can keep the back flat')],
  },
  'Bodyweight squat': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves'],
    steps: ['Feet shoulder width, toes slightly out, arms forward.', 'Sit back and down, chest tall.', 'Drive up through the whole foot.'],
    mistakes: [m('Knees caving in', 'Push them out over the toes'), m('Heels lifting', 'Sit back more and keep the heels down'), m('Rounding the back', 'Keep the chest up and look ahead'), m('Bouncing at the bottom', 'Pause for a beat and drive up')],
  },
  'Romanian deadlift': {
    primary: ['hamstrings', 'glutes'], secondary: ['lowerBack', 'forearm', 'traps'],
    steps: ['Stand tall holding the bar at the thighs, soft knees.', 'Push the hips straight back, keeping the bar close to the legs.', 'Lower until you feel a strong hamstring stretch, back flat.', 'Drive the hips forward to stand.'],
    mistakes: [m('Rounding the back', 'Stop lowering when the back would round'), m('Squatting it down', 'Send the hips back, keep the shins vertical'), m('Bar drifting away from the legs', 'Drag it along your thighs'), m('Leaning back at the top', 'Finish with the glutes squeezed, standing tall')],
  },
  'Dumbbell Romanian deadlift': {
    primary: ['hamstrings', 'glutes'], secondary: ['lowerBack', 'forearm', 'traps'],
    steps: ['Stand tall with a dumbbell in each hand, soft knees.', 'Push the hips back, sliding the weights down the thighs.', 'Lower until the hamstrings stretch, back flat.', 'Drive the hips forward to stand.'],
    mistakes: [m('Rounding the back', 'Stop when the back would round'), m('Squatting instead of hinging', 'Hips go back, not down'), m('Weights swinging forward', 'Keep them close to the legs'), m('Leaning back at the top', 'Stand tall and squeeze the glutes')],
  },
  'Dumbbell shoulder press': {
    primary: ['frontDelt', 'sideDelt'], secondary: ['triceps', 'traps'],
    steps: ['Sit or stand tall, dumbbells at shoulder height, palms forward.', 'Press straight up until the arms are straight.', 'Lower to ear height under control.'],
    mistakes: [m('Arching the lower back', 'Squeeze the glutes and keep the ribs down'), m('Pressing forward, not up', 'Press in a line over the shoulders'), m('Shrugging at the top', 'Keep the neck long'), m('Dropping the weights fast', 'Lower for two seconds')],
  },
  'Lateral raise, light': {
    primary: ['sideDelt'], secondary: ['traps'],
    steps: ['Stand tall with light dumbbells at your sides, elbows slightly bent.', 'Raise the arms out to shoulder height, leading with the elbows.', 'Lower slowly.'],
    mistakes: [m('Swinging with the body', 'Use a lighter weight and stand still'), m('Lifting above shoulder height', 'Stop when the arms are level with the shoulders'), m('Shrugging', 'Keep the shoulders down and neck long'), m('Palms facing up', 'Keep the thumbs slightly lower than the little fingers')],
  },
  'Lat pulldown': {
    primary: ['lats'], secondary: ['biceps', 'rearDelt', 'traps'],
    steps: ['Sit with the thighs under the pads, grip a little wider than the shoulders.', 'Pull the bar to your upper chest, elbows toward your ribs.', 'Let the bar rise until the arms are straight.'],
    mistakes: [m('Leaning back a lot', 'Lean back only slightly and keep the chest up'), m('Pulling the bar behind the neck', 'Pull it to the front of the chest'), m('Using the arms only', 'Start by pulling the shoulder blades down'), m('Letting the weight stack crash', 'Control the bar all the way up')],
  },
  'Seated cable row': {
    primary: ['lats', 'traps'], secondary: ['biceps', 'rearDelt', 'lowerBack'],
    steps: ['Sit tall, feet braced, knees soft, chest up.', 'Pull the handle to your belly, elbows close to your sides.', 'Squeeze the shoulder blades, then let the arms extend slowly.'],
    mistakes: [m('Rocking back and forth', 'Hold the torso still'), m('Shrugging the shoulders', 'Keep them down and back'), m('Rounding the back at the stretch', 'Stay tall as the arms extend'), m('Pulling to the chest', 'Pull toward the belly button')],
  },
  'One-arm dumbbell row': {
    primary: ['lats'], secondary: ['rearDelt', 'biceps', 'traps'],
    steps: ['Place one hand and knee on a bench, back flat.', 'Pull the dumbbell toward the hip, elbow close to the body.', 'Lower until the arm is straight.'],
    mistakes: [m('Twisting the torso', 'Keep the shoulders square to the floor'), m('Pulling with the arm only', 'Think elbow to the hip'), m('Rounding the back', 'Keep it flat from head to hips'), m('Jerking the weight', 'Smooth pull, brief squeeze')],
  },
  'Triceps pushdown': {
    primary: ['triceps'], secondary: ['forearm'],
    steps: ['Stand close to the cable, elbows tucked at your sides.', 'Press the handle down until the arms are straight.', 'Let the hands rise until the forearms are about level.'],
    mistakes: [m('Elbows moving away from the body', 'Pin them to your sides'), m('Leaning over the bar to push', 'Stand tall and use the triceps only'), m('Locking out hard', 'Straighten fully but smoothly'), m('Rushing the way up', 'Control the weight upward')],
  },
  'Leg press': {
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves'],
    steps: ['Feet shoulder width on the platform, back flat on the pad.', 'Lower until the knees are about 90 degrees.', 'Press through the whole foot without locking the knees.'],
    mistakes: [m('Hips lifting off the seat', 'Stop before the lower back rounds'), m('Locking the knees hard', 'Stop just short of straight'), m('Knees caving in', 'Push them out over the toes'), m('Too heavy, short reps', 'Lower the weight for full range')],
  },
  'Hip thrust': {
    primary: ['glutes'], secondary: ['hamstrings', 'quads'],
    steps: ['Upper back on a bench, feet flat, bar or weight over the hips.', 'Drive through the heels until the body is a straight line.', 'Squeeze the glutes at the top, then lower slowly.'],
    mistakes: [m('Arching the lower back at the top', 'Tuck the ribs and finish with the glutes'), m('Pushing through the toes', 'Drive through the heels'), m('Feet too far away', 'Feet close enough that the shins are vertical at the top'), m('Chin lifting up', 'Keep the chin tucked and eyes forward')],
  },
  'Glute bridge': {
    primary: ['glutes'], secondary: ['hamstrings'],
    steps: ['Lie on your back, knees bent, feet flat.', 'Drive through the heels and lift the hips.', 'Squeeze at the top, then lower slowly.'],
    mistakes: [m('Arching the lower back', 'Tuck the ribs down and squeeze the glutes'), m('Pushing through the toes', 'Drive through the heels'), m('Rushing', 'Pause one second at the top')],
  },
  'Standing calf raise': {
    primary: ['calves'], secondary: [],
    steps: ['Stand tall on the balls of the feet.', 'Rise as high as you can and pause.', 'Lower slowly until the heels drop below the step or floor.'],
    mistakes: [m('Bouncing', 'Pause at the top and bottom'), m('Short range', 'Full stretch down, full rise up'), m('Rolling to the outside of the feet', 'Keep the weight under the big toe')],
  },
  Crunch: {
    primary: ['abs'], secondary: ['obliques'],
    steps: ['Lie on your back, knees bent, hands by your temples.', 'Curl the ribs toward the hips, lifting the shoulder blades.', 'Lower slowly.'],
    mistakes: [m('Pulling on the neck', 'Keep the elbows wide and look up'), m('Using momentum', 'Slow reps with a squeeze'), m('Sitting all the way up', 'Lift only the upper back'), m('Feet lifting off the floor', 'Press the feet down gently')],
  },
  'Dead bug': {
    primary: ['abs'], secondary: ['obliques'],
    steps: ['Lie on your back, arms up, knees bent over the hips.', 'Press the lower back into the floor.', 'Lower the opposite arm and leg slowly, then switch.'],
    mistakes: [m('Lower back arching', 'Keep it pressed down or shorten the range'), m('Moving too fast', 'Take three seconds per rep'), m('Holding your breath', 'Breathe out as the arm and leg extend')],
  },
  'Hammer curl': {
    primary: ['biceps', 'forearm'], secondary: [],
    steps: ['Stand tall, palms facing each other.', 'Curl up keeping the thumbs on top.', 'Lower slowly.'],
    mistakes: [m('Swinging the body', 'Brace the belly'), m('Elbows drifting forward', 'Keep them at your sides'), m('Rushing the way down', 'Lower in two to three seconds')],
  },
  'Face pull': {
    primary: ['rearDelt'], secondary: ['traps', 'lats'],
    steps: ['Set the cable at face height with a rope.', 'Pull the rope toward the face, elbows high and wide.', 'Finish with the hands beside the ears, then return slowly.'],
    mistakes: [m('Leaning back to pull', 'Stand tall and use a lighter weight'), m('Elbows dropping low', 'Keep them at shoulder height'), m('Shrugging', 'Keep the shoulders down')],
  },
  'Incline dumbbell press': {
    primary: ['chest', 'frontDelt'], secondary: ['triceps'],
    steps: ['Set the bench at a low incline, shoulder blades pinched back.', 'Press the dumbbells up over the upper chest.', 'Lower until you feel a stretch, elbows about 45 degrees.'],
    mistakes: [m('Bench too steep', 'Use a low incline of about 30 degrees'), m('Elbows flaring wide', 'Tuck to about 45 degrees'), m('Dumbbells crashing together', 'Keep them above the shoulders'), m('Dropping fast', 'Lower for two seconds')],
  },
  'Leg curl': {
    primary: ['hamstrings'], secondary: ['calves'],
    steps: ['Adjust the pad just above the heels.', 'Curl the heels toward the glutes.', 'Return slowly, without letting the weights crash.'],
    mistakes: [m('Hips lifting off the pad', 'Keep the hips down'), m('Swinging the weight', 'Smooth and slow'), m('Short range', 'Full curl, full stretch')],
  },
  'Leg extension': {
    primary: ['quads'], secondary: [],
    steps: ['Adjust the pad just above the ankles.', 'Straighten the legs and squeeze the quads.', 'Lower slowly.'],
    mistakes: [m('Swinging up with momentum', 'Lift smoothly'), m('Lifting the hips', 'Keep them in the seat'), m('Dropping fast', 'Lower for two to three seconds')],
  },
  'Dumbbell shrug': {
    primary: ['traps'], secondary: ['forearm'],
    steps: ['Stand tall, dumbbells at your sides.', 'Lift the shoulders straight up and pause.', 'Lower slowly.'],
    mistakes: [m('Rolling the shoulders', 'Move straight up and down'), m('Bending the elbows', 'Keep the arms straight'), m('Jerking the weight', 'Smooth lift, one second pause')],
  },
  'Bird dog': {
    primary: ['lowerBack'], secondary: ['glutes', 'abs'],
    steps: ['Start on hands and knees, back flat.', 'Reach one arm and the opposite leg out until level with the body.', 'Hold briefly, return, switch sides.'],
    mistakes: [m('Hips rotating', 'Keep the hips square to the floor'), m('Back arching', 'Brace the belly and reach, do not lift high'), m('Rushing', 'Slow and steady, with a pause')],
  },
  'Dead hang': {
    primary: ['forearm'], secondary: ['lats'],
    steps: ['Grip the bar just wider than the shoulders.', 'Hang with the shoulders pulled slightly down.', 'Breathe and hold.'],
    mistakes: [m('Letting the shoulders shrug up to the ears', 'Pull them gently down'), m('Swinging', 'Brace the belly'), m('Holding until the grip fails and dropping', 'Step down before the grip gives out')],
  },
  'Back extension': {
    primary: ['lowerBack'], secondary: ['glutes', 'hamstrings'],
    steps: ['Set the pad at hip height, body in a straight line.', 'Lower slowly with a flat back.', 'Lift until the body is straight, no further.'],
    mistakes: [m('Over-arching at the top', 'Stop when the body is a straight line'), m('Jerking up', 'Lift smoothly in two seconds'), m('Rounding the back at the bottom', 'Do a smaller range')],
  },
  'Russian twist': {
    primary: ['obliques'], secondary: ['abs'],
    steps: ['Sit leaning back slightly, chest tall, feet on the floor.', 'Rotate the ribs side to side.', 'Move slowly with a brace.'],
    mistakes: [m('Swinging the arms only', 'Rotate the ribs'), m('Rounding the back', 'Keep the chest up'), m('Going too fast', 'Slow, one second each side')],
  },
  'Overhead triceps extension': {
    primary: ['triceps'], secondary: [],
    steps: ['Hold one dumbbell overhead with both hands, elbows by the ears.', 'Lower it behind the head, elbows still.', 'Straighten the arms.'],
    mistakes: [m('Elbows flaring', 'Keep them pointing forward'), m('Arching the back', 'Brace the belly and squeeze the glutes'), m('Weight too heavy', 'Use a lighter dumbbell')],
  },
  'Bench dips': {
    primary: ['triceps'], secondary: ['chest', 'frontDelt'],
    steps: ['Hands on the bench behind you, fingers forward.', 'Lower until the elbows are about 90 degrees.', 'Press up until the arms are straight.'],
    mistakes: [m('Going too deep', 'Stop at 90 degrees to spare the shoulders'), m('Hips drifting away from the bench', 'Keep them close'), m('Shoulders shrugging up', 'Keep the shoulders down')],
  },
  'Reverse fly': {
    primary: ['rearDelt'], secondary: ['traps', 'lats'],
    steps: ['Hinge forward, back flat, arms hanging.', 'Open the arms to the sides, elbows slightly bent.', 'Lower slowly.'],
    mistakes: [m('Swinging the body', 'Hold the torso still'), m('Shrugging', 'Keep the neck long'), m('Going too heavy', 'Pick a light weight')],
  },
  'Farmer carry, 30 seconds': {
    primary: ['forearm', 'traps'], secondary: ['abs', 'obliques'],
    steps: ['Pick up a weight in each hand and stand tall.', 'Walk with short, steady steps for the time.', 'Keep the shoulders down and back.'],
    mistakes: [m('Leaning to one side', 'Keep the body upright'), m('Shrugging up', 'Keep the shoulders down'), m('Rushing', 'Short, steady steps')],
  },
};

const GROUP_OF: Record<string, GroupName> = {};
for (const [n, g] of libraryGroups()) GROUP_OF[n] = g;

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest', frontDelt: 'Front shoulders', sideDelt: 'Side shoulders', rearDelt: 'Rear shoulders', biceps: 'Biceps', triceps: 'Triceps', forearm: 'Forearms',
  abs: 'Abs', obliques: 'Obliques', lats: 'Lats', traps: 'Traps', lowerBack: 'Lower back', glutes: 'Glutes', quads: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves',
};
export const muscleList = (ms: Muscle[]) => ms.map((x) => MUSCLE_LABEL[x]).join(', ');

/** Guide for an exercise name. Falls back to the muscle group's guide, then to an empty guide for names we do not know. */
export function infoFor(name: string): Info {
  const e = E[name];
  if (e) return { ...e, figure: e.figure ?? FIGURE_FOR[name], generic: false };
  const g = GROUP_OF[name];
  if (g) return { figure: FIGURE_FOR[name], primary: GROUP_MUSCLES[g].primary, secondary: GROUP_MUSCLES[g].secondary, steps: GENERIC[g].steps, mistakes: GENERIC[g].mistakes, generic: true };
  return { primary: [], secondary: [], steps: [], mistakes: [], generic: true };
}

export const hasGuide = (name: string) => infoFor(name).steps.length > 0;
export const guideNames = () => Object.keys(E);
export const groupNames = () => Object.keys(GROUP_MUSCLES) as GroupName[];
export const genericFor = (g: GroupName) => GENERIC[g];
export const youtubeLink = (name: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper form`)}`;

/** What you need for an exercise, worked out from its name and the equipment levels in the library. Never empty. */
export function equipmentFor(name: string): string[] {
  const n = name.toLowerCase();
  const out: string[] = [];
  const add = (...x: string[]) => x.forEach((y) => !out.includes(y) && out.push(y));
  if (/^bench press$/.test(n)) add('Barbell', 'Bench');
  else if (/machine|leg press|leg extension|leg curl|back extension/.test(n)) add('Machine');
  else if (/cable|pushdown|pulldown|face pull|woodchop/.test(n) && !/dumbbell or cable/.test(n)) add('Cable machine');
  else if (/pull-ups|chin-up|dead hang|hanging/.test(n)) add('Pull-up bar');
  else if (/t-bar|barbell/.test(n)) add('Barbell');
  else if (/^romanian deadlift$/.test(n)) add('Barbell');
  else if (/hip thrust/.test(n)) add('Barbell', 'Bench');
  else if (/ab wheel/.test(n)) add('Ab wheel');
  else if (/backpack/.test(n)) add('Backpack');
  else if (/towel/.test(n)) add('Towel');
  else if (/table triceps/.test(n)) add('Table');
  else if (/bench dips/.test(n)) add('Bench or sturdy chair');
  else if (/step-up|box squat|sit to stand/.test(n)) add('Step, box or chair');
  else if (/wall/.test(n)) add('A wall');
  else if (/dumbbell|goblet|arnold|raise, light|reverse fly|biceps curl|hammer curl|kickback|shrug|wrist curl|reverse curl|farmer|suitcase|one-arm|chest-supported|floor press|overhead triceps|fly/.test(n)) {
    add('Dumbbells');
    if (/incline|chest-supported/.test(n)) add('Bench');
  } else if (/plank|crunch|bridge|dead bug|bird dog|superman|hollow|russian|donkey|squeeze/.test(n)) add('Mat (optional)');
  if (!out.length) {
    const e = libraryInfo().find((x) => x.name.toLowerCase() === n);
    add(e && !e.eq.includes('none') ? 'Gym equipment' : 'Bodyweight');
  }
  return out;
}
