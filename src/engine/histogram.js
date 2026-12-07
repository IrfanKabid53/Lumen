// Histogram of the actual rendered pixels (8-bit display values).

export function computeHistogram(data) {
  const luma = new Uint32Array(256), r = new Uint32Array(256), g = new Uint32Array(256), b = new Uint32Array(256);
  let hi = 0, lo = 0, sum = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const R = data[i], G = data[i + 1], B = data[i + 2];
    const Y = Math.round(0.2126 * R + 0.7152 * G + 0.0722 * B);
    luma[Y]++; r[R]++; g[G]++; b[B]++;
    sum += Y;
    if (R >= 253 || G >= 253 || B >= 253) hi++;
    if (Y <= 3) lo++;
  }
  return { luma, r, g, b, clipHigh: hi / n, clipLow: lo / n, mean: sum / n / 255, pixels: n };
}

export function describeHistogram(h) {
  if (h.clipHigh > 0.05) return "Many pixels are clipped to pure white — highlight detail is lost. Reduce exposure.";
  if (h.clipLow > 0.25) return "A large share of the image is near black — shadow detail is crushed. Add light or raise exposure.";
  if (h.mean < 0.22) return "The histogram is bunched to the left: the image is underexposed.";
  if (h.mean > 0.65) return "The histogram is bunched to the right: the image is overexposed.";
  return "The tones are spread across the range without heavy clipping — a balanced exposure.";
}
