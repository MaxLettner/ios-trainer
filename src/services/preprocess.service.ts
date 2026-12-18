export interface IRgba { data: Uint8ClampedArray, width: number, height: number }

// grayscale, invert light-on-dark screens, stretch contrast between the 2nd and 98th percentile
export const preprocess = (image: IRgba): IRgba => {
  const { data, width, height } = image
  const pixels: number = width * height
  const luma: Uint8ClampedArray = new Uint8ClampedArray(pixels)
  const histogram: number[] = new Array(256).fill(0)
  let sum: number = 0

  for(let i: number = 0; i < pixels; i++) {
    const y: number = Math.round(0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2])
    luma[i] = y
    sum += y
  }

  // tesseract wants dark text on light background
  const invert: boolean = sum / pixels < 128
  for(let i: number = 0; i < pixels; i++) {
    if(invert) luma[i] = 255 - luma[i]
    histogram[luma[i]]++
  }

  const percentile = (p: number): number => {
    let count: number = 0
    for(let v: number = 0; v < 256; v++) {
      count += histogram[v]
      if(count >= pixels * p) return v
    }
    return 255
  }
  const low: number = percentile(0.02)
  const high: number = Math.max(percentile(0.98), low + 1)

  const out: Uint8ClampedArray = new Uint8ClampedArray(pixels * 4)
  for(let i: number = 0; i < pixels; i++) {
    const v: number = (luma[i] - low) * 255 / (high - low)
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v
    out[i * 4 + 3] = 255
  }
  return { data: out, width, height }
}
