import { Modal, View } from 'react-native';

import { badgeLabel } from './achievementsCore';
import { color } from './theme';
import { Button, Card, T } from './ui';

/** Shown once when a new milestone is reached. */
export function BadgePopup({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  if (!ids.length) return null;
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: 24 }}>
        <Card bg={color.yellow} pad={24} radius={32} style={{ gap: 12 }}>
          <T size={14} weight="bold" tint={color.inkSoft}>{ids.length > 1 ? `${ids.length} new achievements` : 'New achievement'}</T>
          {ids.slice(0, 4).map((id) => {
            const b = badgeLabel(id);
            return (
              <View key={id} style={{ gap: 0 }}>
                <T size={ids.length > 1 ? 26 : 40} weight="bold" tint={color.ink}>{`✓ ${b.big}`}</T>
                <T size={16} weight="semibold" tint={color.inkSoft}>{b.small}</T>
              </View>
            );
          })}
          {ids.length > 4 ? <T size={14} tint={color.inkSoft}>{`and ${ids.length - 4} more on the Progress tab`}</T> : null}
          <Button label="Nice" onPress={onClose} bg={color.ink} fg={color.yellow} />
        </Card>
      </View>
    </Modal>
  );
}
