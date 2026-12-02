import { describe, expect, it } from 'vitest'
import { classifyExpression } from './utils'

const shape = (values) =>
  Object.entries(values).map(([categoryName, score]) => ({ categoryName, score }))

describe('classifyExpression', () => {
  it('reads a smile as Happy', () => {
    expect(
      classifyExpression(shape({ mouthSmileLeft: 0.8, mouthSmileRight: 0.75 }))
    ).toBe('Happy')
  })

  it('does not call a one-sided smile Happy', () => {
    expect(
      classifyExpression(shape({ mouthSmileLeft: 0.9, mouthSmileRight: 0.1 }))
    ).toBe('Neutral')
  })

  it('reads an open jaw with raised brows as Surprised', () => {
    expect(
      classifyExpression(shape({ jawOpen: 0.8, browInnerUp: 0.7 }))
    ).toBe('Surprised')
  })

  it('reads a frown as Sad', () => {
    expect(
      classifyExpression(shape({ mouthFrownLeft: 0.8, mouthFrownRight: 0.7 }))
    ).toBe('Sad')
  })

  it('gives a smile priority over surprise and frown signals', () => {
    expect(
      classifyExpression(
        shape({
          mouthSmileLeft: 0.9,
          mouthSmileRight: 0.9,
          jawOpen: 0.9,
          browInnerUp: 0.9,
          mouthFrownLeft: 0.9,
          mouthFrownRight: 0.9
        })
      )
    ).toBe('Happy')
  })

  it('keeps a neutral face Neutral', () => {
    expect(
      classifyExpression(
        shape({
          mouthSmileLeft: 0.1,
          mouthSmileRight: 0.1,
          jawOpen: 0.2,
          browInnerUp: 0.2,
          mouthFrownLeft: 0.1,
          mouthFrownRight: 0.1
        })
      )
    ).toBe('Neutral')
  })

  it('uses strict thresholds rather than inclusive ones', () => {
    expect(
      classifyExpression(shape({ mouthSmileLeft: 0.5, mouthSmileRight: 0.5 }))
    ).toBe('Neutral')
    expect(
      classifyExpression(shape({ mouthFrownLeft: 0.5, mouthFrownRight: 0.5 }))
    ).toBe('Neutral')
  })

  it('handles missing blendshape categories as Neutral', () => {
    expect(classifyExpression([])).toBe('Neutral')
  })
})
