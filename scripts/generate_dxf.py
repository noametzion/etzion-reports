#!/usr/bin/env python3
import sys
import json
import io
import ezdxf
from ezdxf.math import Vec3
from pyproj import Transformer

FILE_COLORS = [1, 3, 5, 30, 6, 4, 6, 8, 2, 4]

_to_itm = Transformer.from_crs('EPSG:4326', 'EPSG:2039', always_xy=True)

def sanitize(name):
    return ''.join(c if c.isalnum() or c in '$-_' else '_' for c in name)[:31]

def project(lat, lng):
    x, y = _to_itm.transform(lng, lat)
    return x, y

def generate(data):
    doc = ezdxf.new('R2010')
    doc.header['$INSUNITS'] = 6    # metres
    doc.header['$MEASUREMENT'] = 1  # metric
    msp = doc.modelspace()
    files = data['files']

    min_x = min_y = float('inf')
    max_x = max_y = float('-inf')

    for i, f in enumerate(files):
        layer = sanitize(f['fileName'])
        color = FILE_COLORS[i % len(FILE_COLORS)]
        layer_obj = doc.layers.add(layer)
        layer_obj.color = color

        grp = doc.groups.new(layer)
        entities = []

        for segment in f['positions']:
            if len(segment) < 2:
                continue
            pts = [project(lat, lng) for lat, lng in segment]
            for x, y in pts:
                min_x = min(min_x, x)
                min_y = min(min_y, y)
                max_x = max(max_x, x)
                max_y = max(max_y, y)
            entity = msp.add_lwpolyline(pts, dxfattribs={'layer': layer})
            entities.append(entity)

        grp.extend(entities)

    if min_x < float('inf'):
        pad_x = (max_x - min_x) * 0.05
        pad_y = (max_y - min_y) * 0.05
        ext_min = Vec3(min_x - pad_x, min_y - pad_y, 0)
        ext_max = Vec3(max_x + pad_x, max_y + pad_y, 0)

        # update_extents() reads from msp layout attrs, not from doc.header directly
        msp.dxf.extmin = ext_min
        msp.dxf.extmax = ext_max
        msp.dxf.limmin = (min_x - pad_x, min_y - pad_y)
        msp.dxf.limmax = (max_x + pad_x, max_y + pad_y)

        cx = (min_x + max_x) / 2
        cy = (min_y + max_y) / 2
        height = (max_y - min_y) + 2 * pad_y

        vports = doc.viewports.get_config('*Active')
        if vports:
            vp = vports[0]
            vp.dxf.center = (cx, cy)
            vp.dxf.height = height

    buf = io.StringIO()
    doc.write(buf)
    return buf.getvalue()

if __name__ == '__main__':
    data = json.loads(sys.stdin.read())
    sys.stdout.write(generate(data))
