"use client";

import { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/app/config/firebase';
import { DxfFileData, downloadDxf } from '@/app/utils/exportDxf';

const generateDxf = httpsCallable<{ files: DxfFileData[]; oldConversion: boolean }, { dxf: string }>(functions, 'generate_dxf');

export function useDxfExporter() {
  const [isExporting, setIsExporting] = useState(false);

  const exportDxf = async (files: DxfFileData[], projectName: string, oldConversion = false) => {
    setIsExporting(true);
    try {
      const { data } = await generateDxf({ files, oldConversion });
      downloadDxf(data.dxf, oldConversion ? `${projectName} - old conversion` : projectName);
    } catch (error) {
      console.error('Error exporting DXF:', error);
    } finally {
      setIsExporting(false);
    }
  };

  return { exportDxf, isExporting };
}
