# Reproducible original lab props

Blender 4.3.2, Python procedural meshes with real bevel modifiers, weighted normals,
curves, material distinctions and hand-authored part placement. Assets have no
imported third-party mesh/texture. Each object is editable in the source script;
runtime GLBs are batched by material except the moving nodes listed in the
public asset README.

For exact numeric outlines, convert the already-vendored IBM Plex Mono WOFF2 to
a temporary TTF (not distributed, retains original names and glyph design):

```sh
python - <<'PY'
from fontTools.ttLib import TTFont
f = TTFont('public/fonts/plex-mono-semibold.woff2')
f.flavor = None
f.save('/tmp/plex-mono.ttf')
PY
blender -b -t 4 --python art/lab-props/build_props.py -- /tmp/lab-props /tmp/plex-mono.ttf
```

Set `RUBOX_SKIP_RENDER=1` to export GLBs without studio renders.
Requires FontTools + Brotli for temporary WOFF2 decode.
Source creates named geometry, exports four GLB-2.0 models and measured
bounding boxes/triangles manifest; the published manifest additionally records
verified glTF primitive counts and Git blob SHAs. Use the existing licensed
Plex font for glyph geometry. See `public/lab-props/README.md` and
`public/fonts/LICENSE.txt` for rights and coordinate details.

The project has no new external asset dependency. These are original RuBox
assets created for the project, no copied paid assets.
