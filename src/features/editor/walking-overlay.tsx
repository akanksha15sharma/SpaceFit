import { useMemo } from 'react';
import { Circle, Image, Line, Text } from 'react-konva';
import type { WalkingResult } from '@/lib/walking/types';
export type WalkingHeatmap = 'accessibility' | 'clearance';
export function WalkingOverlay({
  result,
  mode,
  showHeatmap,
  showPath,
  pixel,
  widthM,
  layer,
}: {
  result: WalkingResult;
  mode: WalkingHeatmap;
  showHeatmap: boolean;
  showPath: boolean;
  pixel: number;
  widthM: number;
  layer: 'floor' | 'annotations';
}) {
  const image = useMemo(() => {
    if (!showHeatmap || layer !== 'floor') return null;
    const canvas = document.createElement('canvas');
    canvas.width = result.grid.cols;
    canvas.height = result.grid.rows;
    const context = canvas.getContext('2d');
    if (!context) return null;
    const data = context.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < result.states.length; i++) {
      const state = result.states[i]!;
      if (state === 0) continue;
      let color: number[];
      if (mode === 'clearance') {
        const fraction = Math.min(
          1,
          result.clearanceM[i]! / Math.max(widthM * 2, 1),
        );
        color = [
          Math.round(203 - 111 * fraction),
          Math.round(134 + 40 * fraction),
          Math.round(78 + 35 * fraction),
          95,
        ];
      } else
        color =
          state === 3
            ? [109, 157, 115, 85]
            : state === 2
              ? [139, 117, 170, 105]
              : [208, 163, 78, 80];
      if (result.narrow[i]) color = [208, 142, 54, 135];
      data.data.set(color, i * 4);
    }
    context.putImageData(data, 0, 0);
    return canvas;
  }, [result, mode, showHeatmap, widthM, layer]);
  if (layer === 'floor')
    return image ? (
      <Image
        image={image}
        x={0}
        y={0}
        width={result.grid.cols * result.grid.cellSizeM}
        height={result.grid.rows * result.grid.cellSizeM}
        imageSmoothingEnabled={false}
        listening={false}
      />
    ) : null;
  return (
    <>
      {showHeatmap &&
        result.narrowPassages
          .slice(0, 20)
          .map((passage) => (
            <Circle
              key={passage.id}
              x={passage.point.x}
              y={passage.point.y}
              radius={5 * pixel}
              stroke="#ae7b34"
              strokeWidth={2 * pixel}
              fill="#fff7df"
              listening={false}
            />
          ))}
      {showPath && result.path.length > 2 && (
        <Line
          points={Array.from(result.path)}
          stroke="#386f70"
          strokeWidth={3 * pixel}
          lineCap="round"
          lineJoin="round"
          listening={false}
        />
      )}
      {result.startPoint && (
        <>
          <Circle
            x={result.startPoint.x}
            y={result.startPoint.y}
            radius={6 * pixel}
            fill={
              result.startStatus === 'valid' || result.startStatus === 'auto'
                ? '#4e7d5b'
                : '#bb6950'
            }
            stroke="white"
            strokeWidth={2 * pixel}
            listening={false}
          />
          <Text
            x={result.startPoint.x + 10 * pixel}
            y={result.startPoint.y - 14 * pixel}
            text="START"
            fontSize={10 * pixel}
            fill="#4e7151"
            listening={false}
          />
        </>
      )}
      {result.goalPoint && (
        <>
          <Circle
            x={result.goalPoint.x}
            y={result.goalPoint.y}
            radius={6 * pixel}
            fill={result.routeStatus === 'found' ? '#386f70' : '#bb6950'}
            stroke="white"
            strokeWidth={2 * pixel}
            listening={false}
          />
          <Text
            x={result.goalPoint.x + 10 * pixel}
            y={result.goalPoint.y - 14 * pixel}
            text="GOAL"
            fontSize={10 * pixel}
            fill="#486f6c"
            listening={false}
          />
        </>
      )}
    </>
  );
}
