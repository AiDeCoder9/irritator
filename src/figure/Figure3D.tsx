import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';
// eslint-disable-next-line import/extensions
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { ALL_PROPS, LIVE, MODELS } from './figure3dAssets';
import { widthScale } from './bodyScale';
import { loadFood } from '../food';
import { lastOf } from '../measureCore';
import { loadMeasures } from '../measureStore';
import { loadWater } from '../water';
import { liftFirst, tempoAt } from './tempo';
import { offReason, resetGuard, stage, stageError, stageOk } from './liveGuard';
import { EXERCISES, FRAME } from './poses';

const ASPECT = 320 / 280;
const FRAME_MS = 33;
const BG = 0x2c2c31;
/** Shows a status line on the figure while live 3D is being proven on real phones. */
const DEBUG = true;

const b64ToBuffer = (b64: string): ArrayBuffer => {
  const bin = globalThis.atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
};

async function loadGlb(model: number): Promise<ArrayBuffer> {
  const asset = Asset.fromModule(model);
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  const b64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  return b64ToBuffer(b64);
}

export const hasLive = (id: string) => id in LIVE;

type Props = { id: string; label: string; sex?: 'male' | 'female' | null; fallback: ReactNode };

/**
 * Live 3D figure: a rigged character plays a baked clip, with the same slow-lowering timing as the drawn figure.
 * If anything fails on the phone (GL, file read, parse) the drawn figure is shown instead.
 */
export function Figure3D({ id, label, sex, fallback }: Props) {
  const [failed, setFailed] = useState(false);
  const [epoch, setEpoch] = useState(0);
  // The marker is written before the GL view is even created, so a crash while it starts is also recorded.
  const [off, setOff] = useState<string | null>(() => {
    const r = offReason();
    if (!r && hasLive(id)) stage('mount');
    return r;
  });
  const cur = useRef('start');
  const [info, setInfo] = useState('starting');
  const stop = useRef<() => void>(() => {});
  const dead = useRef(false);
  const errored = useRef(false);
  // Leaving the page normally means no native crash happened: clear the step marker (unless an error was recorded).
  useEffect(() => () => { dead.current = true; stop.current(); if (!errored.current) stageOk(); }, []);
  if (off || failed || !hasLive(id)) {
    const why = off ?? (failed ? offReason() : null);
    return (
      <View>
        {fallback}
        {why ? (
          <Text onPress={() => { resetGuard(); setFailed(false); setOff(null); setEpoch((n) => n + 1); }} style={{ color: '#9A9AA2', fontSize: 11, marginTop: 6 }}>
            {why}. Tap here to try 3D again.
          </Text>
        ) : null}
      </View>
    );
  }
  const cfg = LIVE[id];
  const ex = EXERCISES.find((e) => e.id === id);
  const lift = ex ? liftFirst(ex.id, ex.start, ex.end, FRAME.unit) : null;

  const onContext = async (gl: ExpoWebGLRenderingContext) => {
    const at = (n: string) => { cur.current = n; stage(n); };
    try {
      at('renderer');
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      setInfo(`gl ${w}x${h}`);
      const canvas = { width: w, height: h, style: {}, clientWidth: w, clientHeight: h, addEventListener: () => {}, removeEventListener: () => {}, getContext: () => gl } as unknown as HTMLCanvasElement;
      const renderer = new THREE.WebGLRenderer({ canvas, context: gl as unknown as WebGLRenderingContext, antialias: false, alpha: false });
      renderer.setSize(w, h, false);
      renderer.setClearColor(BG, 1);

      at('load');
      const buf = await loadGlb(MODELS[sex === 'female' ? 'female' : 'male']);
      at('parse');
      const gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] } = await new Promise((res, rej) =>
        new GLTFLoader().parse(buf, '', (g) => res(g as never), rej));
      if (dead.current) { renderer.dispose(); return; }
      const clip = gltf.animations.find((c) => c.name === id);
      if (!clip) throw new Error('clip missing');

      setInfo((i) => `${i} | model ${Math.round(buf.byteLength / 1024)}KB clip ${clip.duration.toFixed(2)}s`);
      at('scene');
      const scene = new THREE.Scene();
      scene.add(new THREE.AmbientLight(0xffffff, 1.3));
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(3, 4, 3);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xfff2c0, 0.8);
      rim.position.set(-2, 2, -3);
      scene.add(rim);
      const floor = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), new THREE.MeshBasicMaterial({ color: 0x232327 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0.002, cfg.centerZ);
      scene.add(floor);

      gltf.scene.traverse((o) => {
        if ((o as THREE.SkinnedMesh).isSkinnedMesh) o.frustumCulled = false;
      });
      for (const n of ALL_PROPS) {
        const o = gltf.scene.getObjectByName(n);
        if (o) o.visible = cfg.props.includes(n);
      }
      // Wider or slimmer from your own numbers. Height stays as it is.
      try {
        const m = loadMeasures();
        const sc = widthScale({ sex, weightKg: loadWater().weightKg, heightCm: loadFood().targets.heightCm, waistCm: lastOf(m, 'waist')?.v, chestCm: lastOf(m, 'chest')?.v, hipsCm: lastOf(m, 'hips')?.v });
        gltf.scene.scale.set(sc, 1, sc);
      } catch {
        // The stock body is fine.
      }
      scene.add(gltf.scene);
      let meshes = 0;
      gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });

      const halfH = cfg.height / 2, halfW = halfH * (w / h);
      const cam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 50);
      cam.position.set(8, cfg.centerY, cfg.centerZ);
      cam.lookAt(0, cfg.centerY, cfg.centerZ);

      const mixer = new THREE.AnimationMixer(gltf.scene);
      const action = mixer.clipAction(clip);
      action.play();
      action.paused = true;

      let calm = false;
      AccessibilityInfo.isReduceMotionEnabled().then((v) => (calm = v)).catch(() => {});
      let alive = true;
      stop.current = () => { alive = false; renderer.dispose(); };
      const t0 = Date.now();
      let last = 0;
      let drawn = 0;
      const frame = () => {
        if (!alive) return;
        try {
        requestAnimationFrame(frame);
        const now = Date.now();
        if (now - last < FRAME_MS) return;
        last = now;
        const u = calm ? 0 : tempoAt(now - t0, lift);
        // ease within the move, like the drawn figure
        const e = u * u * (3 - 2 * u);
        action.time = (cfg.reverse ? 1 - e : e) * clip.duration;
        mixer.update(0);
        if (drawn < 6) at('frame' + (drawn + 1));
        renderer.render(scene, cam);
        gl.endFrameEXP();
        if (++drawn === 6) stageOk();
        if (drawn === 1 || drawn % 60 === 0) setInfo(`gl ${w}x${h} | frames ${drawn} | calls ${renderer.info.render.calls} tris ${renderer.info.render.triangles} | meshes ${meshes}`);
        } catch (e) {
          alive = false;
          errored.current = true;
          stageError(cur.current, e);
          setFailed(true);
        }
      };
      frame();
    } catch (e) {
      errored.current = true;
      stageError(cur.current, e);
      setFailed(true);
    }
  };

  return (
    <View accessibilityRole="image" accessibilityLabel={label} style={{ width: '100%', aspectRatio: ASPECT, backgroundColor: '#2C2C31' }}>
      <GLView key={epoch} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} onContextCreate={onContext} />
      {DEBUG ? <Text pointerEvents="none" style={{ position: 'absolute', left: 6, bottom: 4, right: 6, color: '#F5C400', fontSize: 10 }}>3D: {info}</Text> : null}
    </View>
  );
}
