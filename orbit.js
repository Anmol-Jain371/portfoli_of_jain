/* Paint the planet once. The camera can move across the exposed limb
   without repainting its weather or changing the direction of sunlight. */
function createOrbitalPlate() {
  const size = 768;
  const plate = document.createElement('canvas');
  plate.width = plate.height = size;
  const context = plate.getContext('2d');
  const pixels = context.createImageData(size, size);
  const lattice = new Float32Array(256 * 256);
  let seed = 1977;
  for (let i = 0; i < lattice.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    lattice[i] = seed / 4294967296;
  }
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let u = x - ix, v = y - iy;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const row = (iy & 255) << 8, next = ((iy + 1) & 255) << 8;
    const col = ix & 255, right = (ix + 1) & 255;
    const top = lattice[row + col] * (1 - u) + lattice[row + right] * u;
    return top * (1 - v) + (lattice[next + col] * (1 - u) + lattice[next + right] * u) * v;
  }
  for (let y = 0; y < size; y++) {
    const ny = (y + 0.5) / size * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size * 2 - 1;
      const radius = Math.hypot(nx, ny);
      if (radius >= 1) continue;
      const nz = Math.sqrt(1 - radius * radius);
      const light = Math.max(0, nx * 0.32 - ny * 0.84 - nz * 0.43);
      const u = Math.atan2(nx, nz) * 14, v = Math.asin(ny) * 19;
      const curl = noise(u * 0.22, v * 0.3) * 8;
      const clouds = Math.pow(noise(u + curl, v * 2 + curl) * 0.7 + noise(u * 5, v * 8) * 0.3, 2);
      const air = Math.pow(1 - nz, 8) * light;
      const index = (y * size + x) * 4;
      pixels.data[index] = 5 + light * (13 + clouds * 105) + air * 155;
      pixels.data[index + 1] = 10 + light * (37 + clouds * 106) + air * 177;
      pixels.data[index + 2] = 18 + light * (55 + clouds * 100) + air * 180;
      pixels.data[index + 3] = Math.min(1, (1 - radius) * size / 2) * 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  return plate;
}
