"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapDataPoint } from '@/app/types/report';
import { dataPointsToPositions } from '@/app/utils/mapUtils';
import { useDxfExporter } from '@/app/hooks/useDxfExporter';
import { SURVEY_FILE_COLORS } from '@/app/utils/exportDxf';
import styles from './ProjectLinesMap.module.css';


interface FileMapData {
  displayName: string;
  data: MapDataPoint[];
}

interface ProjectLinesMapProps {
  files: FileMapData[];
  removedPoints: Set<string>;
  onRemovePoint: (key: string) => void;
  projectName: string;
}

const MapFitBounds = ({ positions }: { positions: [number, number][] }) => {
  const map = useMap();
  const initialized = useRef(false);

  useEffect(() => {
    if (!initialized.current && positions.length > 0) {
      map.fitBounds(new L.LatLngBounds(positions), { padding: [20, 20] });
      initialized.current = true;
    }
  }, [positions, map]);

  return null;
};

const ProjectLinesMap: React.FC<ProjectLinesMapProps> = ({ files, removedPoints, onRemovePoint, projectName }) => {
  const [showDots, setShowDots] = useState(false);
  const { exportDxf, isExporting: exporting } = useDxfExporter();

  const fileSegments = useMemo(() =>
    files.map((file, fileIndex) => {
      const filtered = file.data.filter(point => {
        if (point.location === 'break' || point.location === undefined) return true;
        return !removedPoints.has(`${fileIndex}:${point.distance}`);
      });
      return dataPointsToPositions(filtered);
    }),
    [files, removedPoints]
  );

  const initialPositions = useMemo(() =>
    files.flatMap((file) => dataPointsToPositions(file.data).positions.flat()),
    [files]
  );

  const handleExport = (oldConversion: boolean) => {
    const dxfFiles = files.map((file, fileIndex) => ({
      fileName: file.displayName,
      aciColor: SURVEY_FILE_COLORS[fileIndex % SURVEY_FILE_COLORS.length].aci,
      positions: fileSegments[fileIndex].positions,
    }));
    exportDxf(dxfFiles, projectName, oldConversion);
  };

  if (initialPositions.length === 0) {
    return <div className={styles.empty}>No location data available.</div>;
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.toolbar}>
        <button className={styles.toolbarButton} onClick={() => setShowDots(prev => !prev)}>
          {showDots ? 'Hide Dots' : 'Show Dots'}
        </button>
        <button className={styles.toolbarButton} onClick={() => handleExport(false)} disabled={exporting}>
          {exporting ? 'Exporting...' : 'Export DXF'}
        </button>
        <button
          className={styles.toolbarButton}
          onClick={() => handleExport(true)}
          disabled={exporting}
          title="Matches background maps made with the older ITM conversion (about 10 m south-west of the regular export)"
        >
          {exporting ? 'Exporting...' : 'Export DXF (old conversion)'}
        </button>
      </div>
      <MapContainer
        center={initialPositions[0]}
        zoom={13}
        className={styles.map}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        dragging={true}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        {files.map((file, fileIndex) => {
          const color = SURVEY_FILE_COLORS[fileIndex % SURVEY_FILE_COLORS.length].hex;
          const { positions, positionsInfo } = fileSegments[fileIndex];
          return (
            <React.Fragment key={file.displayName}>
              {positions.map((segment, si) => (
                <Polyline key={`${fileIndex}_${si}`} positions={segment} color={color} weight={3}>
                  <Tooltip sticky>{file.displayName}</Tooltip>
                </Polyline>
              ))}
              {showDots && positions.map((segment, si) =>
                segment.map((point, pi) => {
                  const key = `${fileIndex}:${positionsInfo[si][pi].distance}`;
                  return (
                    <CircleMarker
                      key={key}
                      center={point}
                      radius={4}
                      color="white"
                      fillColor={color}
                      weight={1}
                      fillOpacity={0.9}
                      className={styles.removableDot}
                      eventHandlers={{
                        dblclick: () => onRemovePoint(key),
                        mouseover: (e) => {
                          e.target.setStyle({ radius: 6, weight: 2 });
                        },
                        mouseout: (e) => {
                          e.target.setStyle({ radius: 4, weight: 1 });
                        },
                      }}
                    >
                      <Tooltip>Double-click to remove</Tooltip>
                    </CircleMarker>
                  );
                })
              )}
            </React.Fragment>
          );
        })}
        <MapFitBounds positions={initialPositions} />
      </MapContainer>
    </div>
  );
};

export default ProjectLinesMap;
