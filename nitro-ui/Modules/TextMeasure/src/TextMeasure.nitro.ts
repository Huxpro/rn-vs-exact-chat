import { iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/TextMeasure'

/** Measures text exactly like NitroUI's <Text> (UILabel, system font) so list rows can get fixed heights. */
@iOS({ language: 'swift', implementation: { className: 'HybridTextMeasure' } })
export declare class TextMeasure extends HybridObject {
  public constructor()
  /** Screen width in points. */
  readonly screenWidth: number
  /** Height of each text wrapped at `width` points, in `fontSize` regular system font. */
  heights(texts: string[], fontSize: number, width: number): number[]
}
