export const SURVEY_FILE_COLORS: { hex: string; aci: number }[] = [
  { hex: '#B71C1C', aci: 10  }, // red
  { hex: '#2E7D32', aci: 82  }, // green
  { hex: '#1565C0', aci: 142 }, // blue
  { hex: '#6A1B9A', aci: 172 }, // purple
  { hex: '#006064', aci: 120 }, // teal
  { hex: '#4E342E', aci: 34  }, // brown
  { hex: '#E65100', aci: 20  }, // orange
  { hex: '#558B2F', aci: 86  }, // lime
  { hex: '#0D47A1', aci: 160 }, // navy
  { hex: '#880E4F', aci: 190 }, // magenta
  { hex: '#F57F17', aci: 44  }, // amber
  { hex: '#1B5E20', aci: 80  }, // forest green
  { hex: '#283593', aci: 162 }, // cobalt
  { hex: '#9C1458', aci: 192 }, // rose
  { hex: '#004D40', aci: 102 }, // dark teal
  { hex: '#37474F', aci: 252 }, // blue-gray
  { hex: '#F9A825', aci: 50  }, // yellow
  { hex: '#00695C', aci: 104 }, // emerald
  { hex: '#4527A0', aci: 174 }, // indigo
  { hex: '#AD1457', aci: 192 }, // deep pink
  { hex: '#BF360C', aci: 22  }, // burnt sienna
  { hex: '#33691E', aci: 84  }, // moss
  { hex: '#1A237E', aci: 164 }, // dark navy
  { hex: '#5D4037', aci: 34  }, // medium brown
  { hex: '#D84315', aci: 26  }, // terracotta
  { hex: '#00838F', aci: 122 }, // cyan
  { hex: '#4A0E0E', aci: 14  }, // dark maroon
  { hex: '#263238', aci: 254 }, // dark slate
  { hex: '#827717', aci: 58  }, // olive
  { hex: '#78350F', aci: 36  }, // amber brown
];

function sanitizeLayerName(name: string): string {
  return name.replace(/[^A-Za-z0-9$\-_]/g, '_').substring(0, 31);
}


export interface DxfFileData {
  fileName: string;
  aciColor: number;
  positions: [number, number][][];
}

export const exportToDxf = (files: DxfFileData[]): string => {
  const L: string[] = [];
  const p = (...args: (string | number)[]) => args.forEach(a => L.push(String(a)));

  let hc = 0;
  const H = () => (++hc).toString(16).toUpperCase();

  const h = {
    rootDict:        H(), // 1
    ltypeTable:      H(), // 2
    ltypeCont:       H(), // 3
    ltypeByLayer:    H(), // 4
    ltypeByBlock:    H(), // 5
    layerTable:      H(), // 6
    layer0:          H(), // 7
    layers:          files.map(() => H()),
    styleTable:      H(),
    styleStd:        H(),
    vportTable:      H(),
    viewTable:       H(),
    ucsTable:        H(),
    appidTable:      H(),
    appidAcad:       H(),
    dimstyleTable:   H(),
    dimstyleStd:     H(),
    blockrecTable:   H(),
    blockrecModel:   H(),
    blockrecPaper:   H(),
    acadGroupDict:   H(),
    plotStyleDict:   H(),
    plotStyleNormal: H(),
    layoutDict:      H(),
    modelLayout:     H(),
    blockModel:      H(),
    endblkModel:     H(),
    blockPaper:      H(),
    endblkPaper:     H(),
  };

  // ── HEADER ──────────────────────────────────────────────────────────────────
  p('0', 'SECTION', '2', 'HEADER');
  p('9', '$ACADVER',    '1',  'AC1024');
  p('9', '$HANDSEED',   '5',  'FFFF');
  p('9', '$INSUNITS',   '70', 0);   // unitless (degrees)
  p('9', '$MEASUREMENT','70', 1);   // metric
  p('0', 'ENDSEC');

  // ── CLASSES (empty — required section) ─────────────────────────────────────
  p('0', 'SECTION', '2', 'CLASSES');
  p('0', 'ENDSEC');

  // ── TABLES ──────────────────────────────────────────────────────────────────
  p('0', 'SECTION', '2', 'TABLES');

  // VPORT (empty)
  p('0', 'TABLE', '2', 'VPORT', '5', h.vportTable, '330', 0);
  p('100', 'AcDbSymbolTable', '70', 0);
  p('0', 'ENDTAB');

  // LTYPE — Continuous, ByLayer, ByBlock
  p('0', 'TABLE', '2', 'LTYPE', '5', h.ltypeTable, '330', 0);
  p('100', 'AcDbSymbolTable', '70', 3);
  const addLtype = (handle: string, name: string) => {
    p('0', 'LTYPE', '5', handle, '330', h.ltypeTable);
    p('100', 'AcDbSymbolTableRecord', '100', 'AcDbLinetypeTableRecord');
    p('2', name, '70', 0, '3', '', '72', 65, '73', 0, '40', '0.0');
  };
  addLtype(h.ltypeCont,    'Continuous');
  addLtype(h.ltypeByLayer, 'ByLayer');
  addLtype(h.ltypeByBlock, 'ByBlock');
  p('0', 'ENDTAB');

  // LAYER
  p('0', 'TABLE', '2', 'LAYER', '5', h.layerTable, '330', 0);
  p('100', 'AcDbSymbolTable', '70', files.length + 1);
  const addLayer = (handle: string, name: string, color: number, plotStyle: string) => {
    p('0', 'LAYER', '5', handle, '330', h.layerTable);
    p('100', 'AcDbSymbolTableRecord', '100', 'AcDbLayerTableRecord');
    p('2', name, '70', 0, '62', color, '6', 'Continuous', '370', -3, '390', plotStyle);
  };
  addLayer(h.layer0, '0', 7, h.plotStyleNormal);
  files.forEach((file, i) =>
    addLayer(h.layers[i], sanitizeLayerName(file.fileName),
      SURVEY_FILE_COLORS[i % SURVEY_FILE_COLORS.length].aci, h.plotStyleNormal)
  );
  p('0', 'ENDTAB');

  // STYLE
  p('0', 'TABLE', '2', 'STYLE', '5', h.styleTable, '330', 0);
  p('100', 'AcDbSymbolTable', '70', 1);
  p('0', 'STYLE', '5', h.styleStd, '330', h.styleTable);
  p('100', 'AcDbSymbolTableRecord', '100', 'AcDbTextStyleTableRecord');
  p('2', 'Standard', '70', 0, '40', '0.0', '41', '1.0', '50', '0.0', '71', 0, '42', '0.2', '3', 'txt', '4', '');
  p('0', 'ENDTAB');

  // VIEW (empty)
  p('0', 'TABLE', '2', 'VIEW', '5', h.viewTable, '330', 0);
  p('100', 'AcDbSymbolTable', '70', 0);
  p('0', 'ENDTAB');

  // UCS (empty)
  p('0', 'TABLE', '2', 'UCS', '5', h.ucsTable, '330', 0);
  p('100', 'AcDbSymbolTable', '70', 0);
  p('0', 'ENDTAB');

  // APPID
  p('0', 'TABLE', '2', 'APPID', '5', h.appidTable, '330', 0);
  p('100', 'AcDbSymbolTable', '70', 1);
  p('0', 'APPID', '5', h.appidAcad, '330', h.appidTable);
  p('100', 'AcDbSymbolTableRecord', '100', 'AcDbRegAppTableRecord');
  p('2', 'ACAD', '70', 0);
  p('0', 'ENDTAB');

  // DIMSTYLE — Standard
  p('0', 'TABLE', '2', 'DIMSTYLE', '5', h.dimstyleTable, '330', 0);
  p('100', 'AcDbSymbolTable', '70', 1);
  p('100', 'AcDbDimStyleTable');
  p('0', 'DIMSTYLE', '5', h.dimstyleStd, '330', h.dimstyleTable);
  p('100', 'AcDbSymbolTableRecord', '100', 'AcDbDimStyleTableRecord');
  p('2', 'Standard', '70', 0);
  p('0', 'ENDTAB');

  // BLOCK_RECORD — model space has ACAD_XDICTIONARY pointing to modelXDict
  p('0', 'TABLE', '2', 'BLOCK_RECORD', '5', h.blockrecTable, '330', 0);
  p('100', 'AcDbSymbolTable', '70', 2);
  p('0', 'BLOCK_RECORD', '5', h.blockrecModel, '330', h.blockrecTable);
  p('100', 'AcDbSymbolTableRecord', '100', 'AcDbBlockTableRecord');
  p('2', '*MODEL_SPACE', '70', 0, '280', 1, '281', 0);
  p('0', 'BLOCK_RECORD', '5', h.blockrecPaper, '330', h.blockrecTable);
  p('100', 'AcDbSymbolTableRecord', '100', 'AcDbBlockTableRecord');
  p('2', '*PAPER_SPACE', '70', 0, '280', 1, '281', 0);
  p('0', 'ENDTAB');

  p('0', 'ENDSEC');

  // ── BLOCKS ──────────────────────────────────────────────────────────────────
  p('0', 'SECTION', '2', 'BLOCKS');

  p('0', 'BLOCK', '5', h.blockModel, '330', h.blockrecModel);
  p('100', 'AcDbEntity', '8', '0', '100', 'AcDbBlockBegin');
  p('2', '*MODEL_SPACE', '70', 0, '10', '0.0', '20', '0.0', '30', '0.0', '3', '*MODEL_SPACE', '1', '');
  p('0', 'ENDBLK', '5', h.endblkModel, '330', h.blockrecModel);
  p('100', 'AcDbEntity', '8', '0', '100', 'AcDbBlockEnd');

  p('0', 'BLOCK', '5', h.blockPaper, '330', h.blockrecPaper);
  p('100', 'AcDbEntity', '8', '0', '100', 'AcDbBlockBegin');
  p('2', '*PAPER_SPACE', '70', 0, '10', '0.0', '20', '0.0', '30', '0.0', '3', '*PAPER_SPACE', '1', '');
  p('0', 'ENDBLK', '5', h.endblkPaper, '330', h.blockrecPaper);
  p('100', 'AcDbEntity', '8', '0', '100', 'AcDbBlockEnd');

  p('0', 'ENDSEC');

  // ── ENTITIES ────────────────────────────────────────────────────────────────
  p('0', 'SECTION', '2', 'ENTITIES');
  files.forEach((file, i) => {
    const layer = sanitizeLayerName(file.fileName);
    const aci = SURVEY_FILE_COLORS[i % SURVEY_FILE_COLORS.length].aci;
    file.positions.forEach(segment => {
      if (segment.length < 2) return;
      p('0', 'LWPOLYLINE');
      p('5', H());
      p('330', h.blockrecModel);
      p('100', 'AcDbEntity');
      p('8', layer);
      p('62', aci);
      p('100', 'AcDbPolyline');
      p('90', segment.length);
      p('70', 0);
      segment.forEach(([lat, lng]) => {
        p('10', lng.toFixed(6));
        p('20', lat.toFixed(6));
      });
    });
  });
  p('0', 'ENDSEC');

  // ── OBJECTS ─────────────────────────────────────────────────────────────────
  p('0', 'SECTION', '2', 'OBJECTS');

  // Root named-objects dictionary
  p('0', 'DICTIONARY', '5', h.rootDict, '330', 0, '100', 'AcDbDictionary', '281', 1);
  p('3', 'ACAD_GROUP',          '350', h.acadGroupDict);
  p('3', 'ACAD_PLOTSTYLENAME',  '350', h.plotStyleDict);
  p('3', 'ACAD_LAYOUT',         '350', h.layoutDict);

  // ACAD_GROUP (empty)
  p('0', 'DICTIONARY', '5', h.acadGroupDict, '330', h.rootDict, '100', 'AcDbDictionary', '281', 1);

  // ACAD_PLOTSTYLENAME — default "Normal" plot style
  p('0', 'ACDBDICTIONARYWDFLT', '5', h.plotStyleDict, '330', h.rootDict);
  p('100', 'AcDbDictionary', '281', 1);
  p('3', 'Normal', '350', h.plotStyleNormal);
  p('100', 'AcDbDictionaryWithDefault', '340', h.plotStyleNormal);
  p('0', 'ACDBPLACEHOLDER', '5', h.plotStyleNormal, '330', h.plotStyleDict);

  // ACAD_LAYOUT dictionary
  p('0', 'DICTIONARY', '5', h.layoutDict, '330', h.rootDict, '100', 'AcDbDictionary', '281', 1);
  p('3', 'Model', '350', h.modelLayout);

  // Model layout
  p('0', 'LAYOUT', '5', h.modelLayout, '330', h.layoutDict);
  p('100', 'AcDbPlotSettings');
  p('1', '', '2', '', '4', '', '6', '');
  p('40', '0.0', '41', '0.0', '42', '0.0', '43', '0.0', '44', '0.0', '45', '0.0');
  p('46', '0.0', '47', '0.0', '48', '0.0', '49', '0.0');
  p('140', '0.0', '141', '0.0', '142', '1.0', '143', '1.0');
  p('70', 0, '72', 0, '73', 0, '74', 5, '75', 0, '76', 0, '77', 2, '78', 100);
  p('147', '1.0', '148', '0.0', '149', '0.0');
  p('100', 'AcDbLayout');
  p('1', 'Model', '70', 1, '71', 1);
  p('10', '0.0', '20', '0.0', '11', '0.0', '21', '0.0');
  p('12', '0.0', '22', '0.0');
  p('13', '0.0', '23', '0.0', '14', '0.0', '24', '0.0');
  p('146', '0.0');
  p('16', '0.0', '26', '0.0', '36', '0.0');
  p('17', '1.0', '27', '0.0', '37', '0.0');
  p('18', '0.0', '28', '1.0', '38', '0.0');
  p('76', 0, '330', h.blockrecModel);


  p('0', 'ENDSEC');
  p('0', 'EOF');

  return L.join('\r\n');
};

export const downloadDxf = (content: string, name: string) => {
  const blob = new Blob([content], { type: 'application/dxf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.dxf`;
  a.click();
  URL.revokeObjectURL(url);
};
