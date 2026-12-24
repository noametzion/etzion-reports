"use client";

import { useState } from 'react';
import { DxfFileData, downloadDxf } from '@/app/utils/exportDxf';

export function useDxfExporter() {
  const [isExporting, setIsExporting] = useState(false);

  const exportDxf = async (files: DxfFileData[], projectName: string) => {
    setIsExporting(true);
    try {
      const res = await fetch('/api/export-dxf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files }),
      });
      if (!res.ok) {
        console.error('DXF export failed:', await res.text());
        return;
      }
      const content = await res.text();
      downloadDxf(content, projectName);
    } catch (error) {
      console.error('Error exporting DXF:', error);
      throw error;
    } finally {
      setIsExporting(false);
    }
  };

  return { exportDxf, isExporting };
}
