// Renders the SF Symbols the RN app shows (expo-symbols) to @3x PNGs in assets/icons/, so the Lynx app
// draws the same glyphs with a plain <image>. Run on a Mac: `swift scripts/icons.swift` (from lynx/).
import AppKit

let icons: [(String, String, CGFloat, NSColor)] = [
  ("chevron.left", "chevron-left", 22, .black), ("video", "video", 24, .black), ("phone", "phone", 21, .black),
  ("plus", "plus", 24, .black), ("face.smiling", "face-smiling", 20, NSColor(srgbRed: 0x3C/255, green: 0x3C/255, blue: 0x43/255, alpha: 1)),
  ("camera", "camera", 22, .black), ("mic", "mic", 22, .black), ("paperplane.fill", "paperplane", 16, .white),
]
try? FileManager.default.createDirectory(atPath: "assets/icons", withIntermediateDirectories: true)
for (symbol, file, size, color) in icons {
  // box = size + 4 like the RN <SymbolView style={{ width: size + 4, height: size + 4 }}>
  let box = (size + 4) * 3
  let cfg = NSImage.SymbolConfiguration(pointSize: size * 3, weight: .regular).applying(.init(paletteColors: [color]))
  let img = NSImage(systemSymbolName: symbol, accessibilityDescription: nil)!.withSymbolConfiguration(cfg)!
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(box), pixelsHigh: Int(box), bitsPerSample: 8, samplesPerPixel: 4,
                             hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  let s = img.size, k = min(1, box / s.width, box / s.height)
  let w = s.width * k, h = s.height * k
  img.draw(in: NSRect(x: (box - w) / 2, y: (box - h) / 2, width: w, height: h))
  NSGraphicsContext.restoreGraphicsState()
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "assets/icons/\(file)@3x.png"))
}
print("icons: \(icons.count)")
