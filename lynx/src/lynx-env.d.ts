declare module '@lynx-js/types' {
  interface GlobalProps {
    /** prefix of the bundled bitmaps: file:///…/Chat.app/assets/ on iOS, asset:///assets/ on Android */
    assets: string;
    /** safe-area insets in px, from the host */
    top?: number;
    bottom?: number;
  }
}
declare const require: (id: string) => unknown;

export {};
