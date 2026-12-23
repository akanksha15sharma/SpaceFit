import {
  Component,
  Suspense,
  useCallback,
  useState,
  useRef,
  type ReactNode,
} from 'react';
import {
  captureScene,
  type SnapshotRenderer,
} from '@/lib/export/scene-snapshot';
import { downloadBlob, safeFilename } from '@/lib/project-transfer';
import { Canvas } from '@react-three/fiber';
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from 'three';
import { Box, RotateCcw, ArrowLeft, Sun, MousePointer2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatLength, type Room, type Unit } from '@/features/projects/model';
import { roomHeight } from '@/lib/room-elevation';
import type { CameraPreset, SceneEntity } from '@/lib/scene-model';
import { RoomScene, type RenderQuality, type WallView } from './room-scene';
import './viewer.css';
class RenderBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailure();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
interface Props {
  room: Room;
  unit: Unit;
  selection: SceneEntity | null;
  onSelect: (value: SceneEntity | null) => void;
  onBack: () => void;
}
export default function RoomViewer3D({
  room,
  unit,
  selection,
  onSelect,
  onBack,
}: Props) {
  const [quality, setQuality] = useState<RenderQuality>('balanced');
  const [walls, setWalls] = useState<WallView>('cutaway');
  const [floor, setFloor] = useState<'oak' | 'stone'>('oak');
  const [doorAngle, setDoorAngle] = useState(70);
  const [preset, setPreset] = useState<CameraPreset>('perspective');
  const [reset, setReset] = useState(0);
  const [retry, setRetry] = useState(0);
  const [lost, setLost] = useState(false);
  const renderer = useRef<SnapshotRenderer | null>(null);
  const [ready, setReady] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const [exportError, setExportError] = useState('');
  async function snapshot(format: 'png' | 'pdf') {
    setExporting(true);
    setExportMessage('Preparing 3D snapshot…');
    setExportError('');
    try {
      const { canvasBlob, canvasPdf } = await import('@/lib/export/pdf');
      const copy = captureScene(renderer.current);
      const blob =
        format === 'png'
          ? await canvasBlob(copy)
          : await canvasPdf(copy, `SpaceFit 3D | ${room.name}`);
      const name = `${safeFilename(room.name)}-3d-snapshot.${format}`;
      downloadBlob(blob, name);
      setExportMessage(`Download prepared: ${name}`);
    } catch (error) {
      setExportMessage('');
      setExportError(
        error instanceof Error ? error.message : 'Snapshot failed.',
      );
    } finally {
      setExporting(false);
    }
  }
  const onContextLost = useCallback(() => {
    setLost(true);
    setReady(false);
    renderer.current = null;
  }, []);
  const fallback = (
    <div className="viewer-fallback" role="alert">
      <Box size={30} />
      <h3>3D rendering is unavailable.</h3>
      <p>
        This device could not create or retain a WebGL context. Your room and
        unsaved edits are still available in 2D.
      </p>
      <div>
        <Button
          variant="outline"
          onClick={() => {
            setLost(false);
            setRetry((value) => value + 1);
          }}
        >
          Retry 3D
        </Button>
        <Button onClick={onBack}>
          <ArrowLeft />
          Return to 2D
        </Button>
      </div>
    </div>
  );
  return (
    <section className="viewer-3d" aria-label="Interactive 3D room viewer">
      <div className="viewer-controls">
        <div>
          <span className="viewer-mode-label">
            <Box size={15} />
            ROOM IN PERSPECTIVE
          </span>
          <p>
            {formatLength(room.widthM, unit)} ×{' '}
            {formatLength(room.lengthM, unit)} ·{' '}
            {formatLength(roomHeight(room), unit)} high
          </p>
        </div>
        <div className="viewer-control-fields">
          <label>
            Walls
            <select
              value={walls}
              onChange={(event) => setWalls(event.target.value as WallView)}
            >
              <option value="cutaway">Camera-facing cutaway</option>
              <option value="full">All walls</option>
              <option value="hidden">Hide walls & openings</option>
            </select>
          </label>
          <label>
            Floor finish
            <select
              value={floor}
              onChange={(event) =>
                setFloor(event.target.value as 'oak' | 'stone')
              }
            >
              <option value="oak">Warm oak</option>
              <option value="stone">Soft stone</option>
            </select>
          </label>
          <label>
            Render quality
            <select
              value={quality}
              onChange={(event) =>
                setQuality(event.target.value as RenderQuality)
              }
            >
              <option value="eco">Eco · no shadows</option>
              <option value="balanced">Balanced</option>
              <option value="high">High detail</option>
            </select>
          </label>
        </div>
      </div>
      <div className="viewer-camera-controls">
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={preset === 'perspective'}
          onClick={() => {
            setPreset('perspective');
            setReset((value) => value + 1);
          }}
        >
          Perspective
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={preset === 'top'}
          onClick={() => {
            setPreset('top');
            setReset((value) => value + 1);
          }}
        >
          Top view
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setReset((value) => value + 1)}
        >
          <RotateCcw />
          Reset camera
        </Button>
        <label>
          <Sun size={13} />
          Door preview angle
          <input
            aria-label="Door preview angle"
            type="range"
            min={0}
            max={90}
            step={5}
            value={doorAngle}
            onChange={(event) => setDoorAngle(Number(event.target.value))}
          />
          <span>{doorAngle}°</span>
        </label>
      </div>
      <div
        className="viewer-snapshot-controls"
        role="group"
        aria-label="3D snapshot exports"
      >
        <Button
          variant="outline"
          size="sm"
          disabled={!ready || lost || exporting}
          onClick={() => void snapshot('png')}
        >
          3D snapshot PNG
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!ready || lost || exporting}
          onClick={() => void snapshot('pdf')}
        >
          3D snapshot PDF
        </Button>
        <span role="status">{exportMessage}</span>
        {exportError && <span role="alert">{exportError}</span>}
      </div>
      <div className="viewer-stage">
        {lost ? (
          fallback
        ) : (
          <RenderBoundary
            key={`${quality}-${retry}`}
            fallback={fallback}
            onFailure={onContextLost}
          >
            <Suspense
              fallback={
                <p role="status" className="viewer-loading">
                  Preparing room materials…
                </p>
              }
            >
              <Canvas
                aria-label="3D room perspective"
                key={quality}
                frameloop="demand"
                dpr={quality === 'eco' ? 1 : [1, quality === 'high' ? 2 : 1.5]}
                shadows={quality !== 'eco'}
                camera={{ fov: 45, near: 0.01, far: 1000, position: [6, 6, 6] }}
                gl={{
                  antialias: quality !== 'eco',
                  alpha: false,
                  powerPreference:
                    quality === 'eco' ? 'low-power' : 'high-performance',
                }}
                onCreated={({ gl, scene, camera }) => {
                  renderer.current = { gl, scene, camera };
                  setReady(true);
                  gl.toneMapping = ACESFilmicToneMapping;
                  gl.toneMappingExposure = 1.05;
                  gl.outputColorSpace = SRGBColorSpace;
                  gl.shadowMap.type = PCFSoftShadowMap;
                }}
                fallback={fallback}
                onPointerMissed={() => onSelect(null)}
              >
                <RoomScene
                  room={room}
                  selection={selection}
                  onSelect={onSelect}
                  quality={quality}
                  wallView={walls}
                  doorAngle={doorAngle}
                  preset={preset}
                  reset={reset}
                  floor={floor}
                  onContextLost={onContextLost}
                />
              </Canvas>
            </Suspense>
          </RenderBoundary>
        )}
      </div>
      <div className="viewer-help">
        <span>
          <MousePointer2 size={13} />
          Drag to orbit · wheel/pinch to zoom · right-drag to pan
        </span>
        <span>Click an object to edit its properties in the inspector.</span>
      </div>
      <p className="viewer-note">
        One scene unit equals one metre. Geometry and dimensions come directly
        from the current room draft. Door angle, finishes, camera, and quality
        are view settings; they do not change the saved plan. Existing rooms use
        a 2.7 m height until edited.
      </p>
    </section>
  );
}
