import * as FileSystem from 'expo-file-system/legacy';
import Storage from 'expo-sqlite/kv-store';
import { useState } from 'react';
import { Alert } from 'react-native';

const KEY = 'irritator.face.v1';
const FILE = 'face.jpg';

/** The selfie used on the mannequin. It lives in the app's own storage and is never uploaded. */
export const getFace = (): string | null => {
  try { return Storage.getItemSync(KEY); } catch { return null; }
};

export type FaceResult = 'saved' | 'cancelled' | 'denied' | 'unavailable';

/** Opens the camera once, crops to a square, keeps the photo on the phone. The picker is a native module, so an older build says unavailable. */
export async function takeSelfie(): Promise<FaceResult> {
  let picker: typeof import('expo-image-picker');
  try { picker = require('expo-image-picker'); } catch { return 'unavailable'; }
  try {
    const perm = await picker.requestCameraPermissionsAsync();
    if (!perm.granted) return 'denied';
    const r = await picker.launchCameraAsync({ cameraType: picker.CameraType.front, allowsEditing: true, aspect: [1, 1], quality: 0.6 });
    if (r.canceled || !r.assets?.[0]) return 'cancelled';
    const dest = `${FileSystem.documentDirectory}${FILE}`;
    await FileSystem.deleteAsync(dest, { idempotent: true });
    await FileSystem.copyAsync({ from: r.assets[0].uri, to: dest });
    Storage.setItemSync(KEY, `${dest}?v=${Date.now()}`);
    return 'saved';
  } catch {
    return 'unavailable';
  }
}

export async function clearFace() {
  try { await FileSystem.deleteAsync(`${FileSystem.documentDirectory}${FILE}`, { idempotent: true }); } catch { /* nothing to delete */ }
  try { Storage.removeItemSync(KEY); } catch { /* nothing stored */ }
}

export function useFace() {
  const [uri, setUri] = useState<string | null>(() => getFace());
  const retake = async () => {
    const r = await takeSelfie();
    if (r === 'saved') setUri(getFace());
    else if (r === 'denied') Alert.alert('Camera is off', 'Allow the camera for IRRITATOR in your phone settings, then try again.');
    else if (r === 'unavailable') Alert.alert('Not in this version yet', 'The selfie camera comes with the next full app update.');
  };
  const remove = async () => { await clearFace(); setUri(null); };
  return { uri, retake, remove };
}
