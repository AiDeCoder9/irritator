import { ScrollView, View } from 'react-native';

import { color } from './theme';
import { Card, LinkButton, T, topInset, Titled } from './ui';

const BLOCKS: { title: string; lines: string[] }[] = [
  {
    title: 'Stays on this phone',
    lines: [
      'Your streak, workouts, records, food, water, weight, sleep, places and settings are saved on this phone only.',
      'There is no account, no server of ours, no ads and no tracking.',
      'Your gym and home places are compared with your position on the phone. They are never sent anywhere.',
      'Uninstalling the app deletes everything. A backup you share is a text file that holds your data, so keep it private.',
    ],
  },
  {
    title: 'What leaves the phone',
    lines: [
      'Food search: the words you type are sent to the US government food database (USDA FoodData Central), with your free key.',
      'App updates: the app asks GitHub for the list of releases and downloads the new version from there.',
      'Gym address search: Android turns an address you type into a map position using its own location service.',
      'Watch on YouTube: opens your browser with the exercise name as the search.',
    ],
  },
  {
    title: 'Permissions and why',
    lines: [
      'Location: to check you are at your gym when you tap I\'m at the gym, to save a place, and, if you turn on Notice when I leave, to see you leave home or the gym with the app closed. That one needs All the time, and you can turn it off in Settings.',
      'Health Connect: reads steps, sleep, weight, runs, calories and heart rate during runs. It only reads. The app never writes to it.',
      'Notifications and alarms: for the wake-up alarm, reminders and the exercise timer.',
      'Install apps: so the app can install its own updates.',
    ],
  },
  {
    title: 'Health and training',
    lines: [
      'Calorie, water, weight and training suggestions are general guidance, not medical advice. If you have a health condition, are pregnant, or feel pain or dizziness, stop and ask a doctor or a trainer.',
      'Exercise steps and common mistakes are general coaching tips. A trainer should check your form for heavy lifts.',
    ],
  },
];

/** Plain statement of what the app keeps, sends and asks for. */
export function PrivacyScreen({ onBack }: { onBack: () => void }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.black }} contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 60, gap: 14 }}>
      <View style={{ gap: 8 }}>
        <LinkButton label="‹ Back" onPress={onBack} />
        <Titled art="shield">Privacy</Titled>
      </View>
      {BLOCKS.map((b) => (
        <Card key={b.title} pad={18} style={{ gap: 10 }}>
          <T size={18} weight="bold">{b.title}</T>
          {b.lines.map((l) => (
            <T key={l} size={15} tint={color.text2}>{l}</T>
          ))}
        </Card>
      ))}
      <Card pad={18} style={{ gap: 10 }}>
        <T size={18} weight="bold">Credits</T>
        <T size={15} tint={color.text2}>The muscle images are made from the Z-Anatomy 3D atlas (z-anatomy.com), which is built on BodyParts3D from the Database Center for Life Science, Japan. Shared under the Creative Commons Attribution-ShareAlike licence (CC BY-SA). The images were rendered and cut into separate muscle layers for this app.</T>
        <T size={15} tint={color.text2}>The exercise figures are rendered from the Universal Animation Library mannequin by Quaternius (quaternius.com), released into the public domain (CC0). Credit is not required; it is given with thanks.</T>
      </Card>
    </ScrollView>
  );
}
