import { describe, it, expect } from 'vitest'
import { preprocess } from '../src/services/preprocess.service.ts'
import type { IRgba } from '../src/services/preprocess.service.ts'

const image = (values: number[]): IRgba => ({
  data: new Uint8ClampedArray(values.flatMap((v: number) => [v, v, v, 255])),
  width: values.length,
  height: 1
})

describe('preprocess', () => {
  it('inverts dark images and stretches contrast', () => {
    const out: IRgba = preprocess(image([40, 40, 40, 200]))
    expect(out.data[0]).toBe(255)
    expect(out.data[12]).toBe(0)
  })

  it('keeps light images', () => {
    const out: IRgba = preprocess(image([220, 220, 220, 60]))
    expect(out.data[0]).toBe(255)
    expect(out.data[12]).toBe(0)
  })
})
