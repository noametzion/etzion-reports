import { MapDataPoint } from '@/app/types/report';

export interface PositionInfo {
  position: [number, number];
  distance: number;
}

export const dataPointsToPositions = (
  data: MapDataPoint[]
): { positions: [number, number][][]; positionsInfo: PositionInfo[][] } => {
  const positions: [number, number][][] = [];
  const positionsInfo: PositionInfo[][] = [];
  let currentSegment: [number, number][] = [];
  let currentSegmentInfo: PositionInfo[] = [];

  data.forEach((point) => {
    if (point.location === 'break') {
      if (currentSegment.length > 0) {
        positions.push(currentSegment);
        positionsInfo.push(currentSegmentInfo);
        currentSegment = [];
        currentSegmentInfo = [];
      }
    } else if (
      point.location !== undefined &&
      point.location.latitude !== undefined &&
      point.location.longitude !== undefined
    ) {
      currentSegment.push([point.location.latitude, point.location.longitude]);
      currentSegmentInfo.push({ position: [point.location.latitude, point.location.longitude], distance: point.distance });
    }
  });

  if (currentSegment.length > 0) {
    positions.push(currentSegment);
    positionsInfo.push(currentSegmentInfo);
  }

  return { positions, positionsInfo };
};
