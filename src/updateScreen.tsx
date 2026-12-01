import * as Application from 'expo-application';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';

import { compare, installedBuild, type Latest, mbText, pickLatest, RELEASES_URL } from './updateCore';
import { color } from './theme';
import { Button, Card, Hero, LinkButton, T, topInset, Titled } from './ui';
import { FillBar } from './viz';

const APK_TYPE = 'application/vnd.android.package-archive';

type Phase = 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'downloaded' | 'error';

/** Gives up on a request that never answers, so the screen cannot sit on "Checking" forever. */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error('Timed out')), ms);
    p.then((v) => { clearTimeout(id); resolve(v); }, (e) => { clearTimeout(id); reject(e); });
  });
}

/** Check for updates, download the newest APK from GitHub and open Android's installer. */
export function UpdateScreen({ onBack }: { onBack: () => void }) {
  const mine = installedBuild(Application.nativeBuildVersion);
  const [phase, setPhase] = useState<Phase>('idle');
  const [latest, setLatest] = useState<Latest | null>(null);
  const [pct, setPct] = useState(0);
  const [file, setFile] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [js, setJs] = useState<string | null>(null);

  const check = async () => {
    setPhase('checking');
    setMsg(null);
    setJs(null);
    // Small updates (screens, fixes) arrive without a new APK. Fetch those first.
    try {
      if (Updates.isEnabled) {
        const u = await withTimeout(Updates.checkForUpdateAsync(), 20_000);
        if (u.isAvailable) {
          await withTimeout(Updates.fetchUpdateAsync(), 60_000);
          setJs('A small update was downloaded. Restart the app to use it.');
        }
      }
    } catch {
      // No network for this part. The full-app check below reports problems.
    }
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 15_000);
      const res = await fetch(RELEASES_URL, { headers: { Accept: 'application/vnd.github+json' }, signal: ctl.signal }).finally(() => clearTimeout(timer));
      if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
      const found = pickLatest(await res.json());
      setLatest(found);
      setPhase(compare(mine, found) === 'newer' ? 'available' : 'current');
    } catch (e) {
      setMsg(e instanceof Error && e.name !== 'AbortError' ? e.message : 'Could not reach GitHub. Check your connection and try again.');
      setPhase('error');
    }
  };

  const install = async (uri: string) => {
    try {
      const content = await FileSystem.getContentUriAsync(uri);
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: content, flags: 1, type: APK_TYPE });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not open the installer.');
    }
  };

  const download = async () => {
    if (!latest || !FileSystem.cacheDirectory) return;
    setPhase('downloading');
    setPct(0);
    setMsg(null);
    try {
      const target = `${FileSystem.cacheDirectory}irritator-${latest.build}.apk`;
      await FileSystem.deleteAsync(target, { idempotent: true });
      const job = FileSystem.createDownloadResumable(latest.url, target, {}, (p) => {
        if (p.totalBytesExpectedToWrite > 0) setPct((p.totalBytesWritten / p.totalBytesExpectedToWrite) * 100);
      });
      const done = await job.downloadAsync();
      if (!done || done.status >= 400) throw new Error('The download did not finish.');
      setFile(done.uri);
      setPhase('downloaded');
      await install(done.uri);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'The download failed.');
      setPhase('error');
    }
  };

  const allow = () =>
    IntentLauncher.startActivityAsync('android.settings.MANAGE_UNKNOWN_APP_SOURCES', { data: 'package:com.irritator.app' }).catch(() => {});

  if (Platform.OS !== 'android') {
    return (
      <View style={{ flex: 1, backgroundColor: color.black, paddingTop: topInset, paddingHorizontal: 20, gap: 16 }}>
        <LinkButton label="‹ Settings" onPress={onBack} />
        <T tint={color.text2}>Installing updates from the app works on Android only.</T>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}>
        <View>
          <LinkButton label="‹ Settings" onPress={onBack} />
          <Titled size={34} art="download">
            App updates
          </Titled>
        </View>

        <Card pad={18} style={{ gap: 4 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            Installed
          </T>
          <T size={20} weight="bold">
            {mine != null ? `Build ${mine}` : 'Build unknown'}
          </T>
          <T size={14} tint={color.text2}>
            {`Version ${Application.nativeApplicationVersion ?? '?'}. Small changes arrive on their own. Only a full install changes the app itself.`}
          </T>
        </Card>

        {phase === 'available' && latest ? (
          <Card bg={color.yellow} pad={20} radius={28} style={{ gap: 6 }}>
            <T size={14} weight="bold" tint={color.inkSoft}>
              New build ready
            </T>
            <Hero size={44} tint={color.ink} fit>
              {`Build ${latest.build}`}
            </Hero>
            <T size={14} tint={color.inkSoft}>
              {[mbText(latest.bytes), 'Your data stays on this phone.'].filter(Boolean).join('. ')}
            </T>
          </Card>
        ) : null}

        {phase === 'current' ? (
          <Card pad={18} style={{ gap: 4 }}>
            <T size={17} weight="bold" tint={color.ok}>
              You have the newest build.
            </T>
            {latest ? (
              <T size={14} tint={color.text2}>
                {`Latest published: build ${latest.build}.`}
              </T>
            ) : null}
          </Card>
        ) : null}

        {phase === 'downloading' ? (
          <Card pad={18} style={{ gap: 10 }}>
            <T size={14} weight="semibold" tint={color.text2}>
              {`Downloading ${Math.round(pct)}%`}
            </T>
            <FillBar pct={pct} height={10} label="Download progress" />
          </Card>
        ) : null}

        {js ? (
          <T size={15} weight="semibold" tint={color.yellow}>
            {js}
          </T>
        ) : null}
        {msg ? (
          <T size={14} tint={color.yellow}>
            {msg}
          </T>
        ) : null}

        {phase === 'available' ? <Button label="Download and install" onPress={download} /> : null}
        {phase === 'downloaded' && file ? <Button label="Open the installer again" onPress={() => install(file)} /> : null}
        {phase === 'idle' || phase === 'current' || phase === 'error' ? (
          <Button label={phase === 'idle' ? 'Check for updates' : 'Check again'} onPress={check} bg={phase === 'idle' ? color.yellow : color.surface2} fg={phase === 'idle' ? color.ink : color.text} />
        ) : null}
        {phase === 'checking' ? <T tint={color.text2}>Checking…</T> : null}
        {js ? <Button label="Restart now" onPress={() => Updates.reloadAsync().catch(() => {})} bg={color.surface2} fg={color.text} /> : null}

        <Card pad={18} style={{ gap: 6 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            First time?
          </T>
          <T size={14} tint={color.text2}>
            Android asks once to allow installs from IRRITATOR. Turn it on, go back, and tap the installer again.
          </T>
          <LinkButton label="Allow installs from IRRITATOR" onPress={allow} tint={color.yellow} />
        </Card>
      </ScrollView>
    </View>
  );
}
