import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import { useThree, extend, type ThreeElement } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei/core/OrbitControls.js';
import {
  BoxGeometry,
  EdgesGeometry,
  Color,
  Object3D,
  DataTexture,
  RGBAFormat,
  SRGBColorSpace,
  RepeatWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  type InstancedMesh,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  buildRoomScene,
  cameraPose,
  type CameraPreset,
  type SceneBounds,
  type SceneEntity,
  type ScenePart,
  type MaterialKind,
  type ShapeKind,
} from '@/lib/scene-model';
import type { Room } from '@/features/projects/model';
import { emptyPlan } from '@/lib/floor-plan';
import { roomHeight } from '@/lib/room-elevation';
extend({ RoundedBoxGeometry });
declare module '@react-three/fiber' {
  interface ThreeElements {
    roundedBoxGeometry: ThreeElement<typeof RoundedBoxGeometry>;
  }
}
export type RenderQuality = 'eco' | 'balanced' | 'high';
export type WallView = 'cutaway' | 'full' | 'hidden';
interface Props {
  room: Room;
  selection: SceneEntity | null;
  onSelect: (entity: SceneEntity | null) => void;
  quality: RenderQuality;
  wallView: WallView;
  doorAngle: number;
  preset: CameraPreset;
  reset: number;
  floor: 'oak' | 'stone';
  onContextLost: () => void;
}
const sameEntity = (a: SceneEntity | null, b: SceneEntity) =>
  a?.kind === b.kind && a.id === b.id;
function Batch({
  parts,
  shape,
  material,
  selection,
  onSelect,
}: {
  parts: ScenePart[];
  shape: ShapeKind;
  material: MaterialKind;
  selection: SceneEntity | null;
  onSelect: Props['onSelect'];
}) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const transform = new Object3D(),
      color = new Color();
    parts.forEach((part, index) => {
      transform.position.set(...part.position);
      transform.rotation.set(0, part.yaw, 0);
      transform.scale.set(...part.size);
      transform.updateMatrix();
      mesh.current!.setMatrixAt(index, transform.matrix);
      mesh.current!.setColorAt(
        index,
        color.set(sameEntity(selection, part.entity) ? '#d5be7b' : part.color),
      );
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor)
      mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
    invalidate();
  }, [parts, selection, invalidate]);
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, parts.length]}
      castShadow={material !== 'glass' && material !== 'rug'}
      receiveShadow
      onPointerDown={(event) => {
        event.stopPropagation();
        const part = parts[event.instanceId ?? -1];
        if (part) onSelect(part.entity);
      }}
    >
      {shape === 'rounded' ? (
        <roundedBoxGeometry args={[1, 1, 1, 2, 0.04]} />
      ) : shape === 'cylinder' ? (
        <cylinderGeometry args={[0.5, 0.5, 1, 12]} />
      ) : shape === 'sphere' ? (
        <sphereGeometry args={[0.5, 12, 8]} />
      ) : (
        <boxGeometry args={[1, 1, 1]} />
      )}
      <meshStandardMaterial
        color="white"
        roughness={
          material === 'fabric' || material === 'rug'
            ? 0.96
            : material === 'metal'
              ? 0.3
              : material === 'glass'
                ? 0.08
                : material === 'wood'
                  ? 0.65
                  : 0.88
        }
        metalness={
          material === 'metal' ? 0.65 : material === 'glass' ? 0.05 : 0
        }
        transparent={material === 'glass'}
        opacity={material === 'glass' ? 0.3 : 1}
        depthWrite={material !== 'glass'}
      />
    </instancedMesh>
  );
}
function SelectionOutline({ bounds }: { bounds: SceneBounds }) {
  const geometry = useMemo(() => {
    const box = new BoxGeometry(
      ...(bounds.size.map((value) => value + 0.015) as [
        number,
        number,
        number,
      ]),
    );
    const edges = new EdgesGeometry(box, 15);
    box.dispose();
    return edges;
  }, [bounds.size]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments
      geometry={geometry}
      position={bounds.position}
      rotation={[0, bounds.yaw, 0]}
    >
      <lineBasicMaterial
        color="#b58a43"
        depthTest={false}
        transparent
        opacity={0.9}
      />
    </lineSegments>
  );
}
function makeFloorTexture(): DataTexture {
  const size = 256,
    data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const seam = y % 32 < 1,
        grain =
          Math.sin(x * 0.25 + Math.sin(y * 0.3) * 1.4) * 3 +
          Math.sin(x * 0.065 + y * 4) * 2,
        variation = (((x * 13 + y * 37) % 17) - 8) * 0.3;
      const index = (y * size + x) * 4;
      data[index] = seam ? 154 : 209 + grain + variation;
      data[index + 1] = seam ? 131 : 187 + grain + variation;
      data[index + 2] = seam ? 101 : 149 + grain + variation;
      data[index + 3] = 255;
    }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
function Floor({
  width,
  length,
  finish,
}: {
  width: number;
  length: number;
  finish: Props['floor'];
}) {
  const texture = useMemo(() => {
    const value = makeFloorTexture();
    value.repeat.set(width / 2, length / 2);
    return value;
  }, [width, length]);
  useLayoutEffect(() => () => texture.dispose(), [texture]);
  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerDown={(event) => event.stopPropagation()}
      >
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial
          map={finish === 'oak' ? texture : null}
          color={finish === 'oak' ? '#ffffff' : '#c9c8bd'}
          roughness={finish === 'oak' ? 0.72 : 0.92}
        />
      </mesh>
      <mesh position={[0, -0.065, 0]} receiveShadow>
        <boxGeometry args={[width + 0.08, 0.12, length + 0.08]} />
        <meshStandardMaterial color="#dbd7cb" roughness={0.85} />
      </mesh>
    </>
  );
}
export function RoomScene({
  room,
  selection,
  onSelect,
  quality,
  wallView,
  doorAngle,
  preset,
  reset,
  floor,
  onContextLost,
}: Props) {
  const { camera, size, invalidate, gl } = useThree();
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const quadrant = useRef('east,south');
  const [front, setFront] = useState(['east', 'south']);
  const model = useMemo(
    () => buildRoomScene(room, room.layout ?? emptyPlan(), doorAngle),
    [room, doorAngle],
  );
  const pose = useMemo(
    () => cameraPose(room, size.width / Math.max(1, size.height), preset),
    [room, size.width, size.height, preset],
  );
  useLayoutEffect(() => {
    camera.position.set(...pose.position);
    if ('near' in camera) {
      camera.near = pose.near;
      camera.far = pose.far;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(...pose.target);
    controls.current?.target.set(...pose.target);
    controls.current?.update();
    invalidate();
  }, [camera, pose, reset, invalidate]);
  useLayoutEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      onContextLost();
    };
    gl.domElement.addEventListener('webglcontextlost', handler);
    return () => gl.domElement.removeEventListener('webglcontextlost', handler);
  }, [gl, onContextLost]);
  const updateCutaway = useCallback(() => {
    const sides = [
        camera.position.x >= 0 ? 'east' : 'west',
        camera.position.z >= 0 ? 'south' : 'north',
      ],
      key = sides.join(',');
    if (key !== quadrant.current) {
      quadrant.current = key;
      setFront(sides);
    }
  }, [camera]);
  const visible = useMemo(
    () =>
      model.parts.filter(
        (part) =>
          wallView === 'full' ||
          part.entity.kind === 'furniture' ||
          (wallView === 'cutaway' &&
            (part.entity.kind === 'wall'
              ? !front.includes(part.entity.id)
              : !front.includes(
                  (room.layout?.openings ?? []).find(
                    (o) => o.id === part.entity.id,
                  )?.wallId ?? '',
                ))),
      ),
    [model, wallView, front, room.layout],
  );
  const batches = useMemo(() => {
    const groups = new Map<
      string,
      { parts: ScenePart[]; shape: ShapeKind; material: MaterialKind }
    >();
    for (const part of visible) {
      const key = `${part.shape}-${part.material}`;
      let batch = groups.get(key);
      if (!batch) {
        batch = { parts: [], shape: part.shape, material: part.material };
        groups.set(key, batch);
      }
      batch.parts.push(part);
    }
    return [...groups.entries()];
  }, [visible]);
  const selected = model.bounds.find((bounds) =>
    sameEntity(selection, bounds.entity),
  );
  const span = Math.max(room.widthM, room.lengthM, roomHeight(room));
  const shadows = quality !== 'eco';
  return (
    <>
      <color attach="background" args={['#f0f1e9']} />
      <hemisphereLight args={['#f8f5ed', '#9fa98d', 2.3]} />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[-span * 0.4, span * 1.2, span * 0.6]}
        intensity={3.2}
        color="#fff3dc"
        castShadow={shadows}
        shadow-mapSize-width={quality === 'high' ? 2048 : 1024}
        shadow-mapSize-height={quality === 'high' ? 2048 : 1024}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-near={0.1}
        shadow-camera-far={span * 6}
        shadow-normalBias={0.025}
      />
      <directionalLight
        position={[span, span * 0.7, -span]}
        intensity={0.65}
        color="#dce8ec"
      />
      <Floor width={room.widthM} length={room.lengthM} finish={floor} />
      {batches.map(([key, batch]) => (
        <Batch
          key={`${key}-${batch.parts.length}`}
          {...batch}
          selection={selection}
          onSelect={onSelect}
        />
      ))}
      {selected && <SelectionOutline bounds={selected} />}
      <OrbitControls
        ref={controls}
        makeDefault
        target={pose.target}
        enableDamping
        dampingFactor={0.09}
        minDistance={Math.max(0.5, span * 0.12)}
        maxDistance={span * 8}
        minPolarAngle={0.005}
        maxPolarAngle={Math.PI / 2 - 0.03}
        onChange={updateCutaway}
      />
    </>
  );
}
