import io
import ezdxf
from ezdxf.math import Vec3
from pyproj import Transformer

_to_itm = Transformer.from_crs('EPSG:4326', 'EPSG:2039', always_xy=True)

# Older "Israel 1993 to WGS 84 (1)" datum shift (~2 m accuracy). It lands ~10 m south-west of
# _to_itm, and is only meant for matching background maps that were made with it.
_to_itm_old = Transformer.from_pipeline(
    '+proj=pipeline '
    '+step +proj=unitconvert +xy_in=deg +xy_out=rad '
    '+step +proj=push +v_3 '
    '+step +proj=cart +ellps=WGS84 '
    '+step +proj=helmert +x=48 +y=-55 +z=-52 '
    '+step +inv +proj=cart +ellps=GRS80 '
    '+step +proj=pop +v_3 '
    '+step +proj=tmerc +lat_0=31.7343936111111 +lon_0=35.2045169444444 +k=1.0000067 '
    '+x_0=219529.584 +y_0=626907.39 +ellps=GRS80'
)


def sanitize(name):
    return ''.join(c if c.isalnum() or c in '$-_' else '_' for c in name)[:31]


def project(lat, lng, transformer=_to_itm):
    x, y = transformer.transform(lng, lat)
    return x, y


def generate(data):
    doc = ezdxf.new('R2010')
    doc.header['$INSUNITS'] = 6    # metres
    doc.header['$MEASUREMENT'] = 1  # metric
    msp = doc.modelspace()
    files = data['files']
    transformer = _to_itm_old if data.get('oldConversion') is True else _to_itm

    min_x = min_y = float('inf')
    max_x = max_y = float('-inf')

    for f in files:
        layer = sanitize(f['fileName'])
        color = f.get('aciColor', 7)
        layer_obj = doc.layers.add(layer)
        layer_obj.color = color

        grp = doc.groups.new(layer)
        entities = []

        for segment in f['positions']:
            if len(segment) < 2:
                continue
            pts = [project(lat, lng, transformer) for lat, lng in segment]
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
