# Lunar texture provenance

Both lunar maps derive from NASA's **CGI Moon Kit**, Scientific Visualization
Studio visualization 4720 (https://svs.gsfc.nasa.gov/4720), retrieved
2026-09-20 from `https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/`.

| File in this repo       | Source file               | Instrument                          |
|-------------------------|---------------------------|-------------------------------------|
|  `moon_color_4k.jpg`     | `lroc_color_poles_2k.tif` | LRO **LROC WAC** global colour mosaic |
|  `moon_normal_4k.jpg`    | `ldem_16_uint.tif`        | LRO **LOLA** global elevation model   |

## Processing

- Colour: 2048x1024 RGB TIFF converted to JPEG q90. No resampling — it is
  already at the resolution the Earth albedo uses.
- Normal: the 5760x2880 16-bit LOLA elevation model resampled to 4096x2048,
  then converted to a tangent-space normal map by central differences, with
  the longitude gradient scaled by 1/cos(latitude) to correct for
  equirectangular texel compression toward the poles. Mean surface tilt of the
  result is 23.5 degrees. This is a **shading** map — the 16-bit elevation
  range was normalised away, so it must not be read as elevation data.

Both are equirectangular (simple cylindrical), which is what
`THREE.SphereGeometry`'s default UV layout expects.

## Licence

NASA SVS material is in the public domain and free to use. NASA does not
endorse any non-US Government entity and does not certify third-party use.
Credit: *NASA's Scientific Visualization Studio*; LROC WAC mosaic courtesy
NASA/GSFC/Arizona State University; LOLA DEM courtesy NASA/GSFC.
