internal import NitroModules
internal import UIKit

final class HybridTextMeasure: HybridTextMeasureSpec {
  // Same setup as NitroUIRenderer's HybridLabel/LabelView, so heights match what <Text> renders.
  private let label = UILabel()

  var screenWidth: Double {
    return Double(UIScreen.main.bounds.width)
  }

  func heights(texts: [String], fontSize: Double, width: Double) throws -> [Double] {
    let font = UIFont.systemFont(ofSize: fontSize, weight: .regular)
    let paragraph = NSMutableParagraphStyle()
    paragraph.alignment = .natural
    paragraph.lineBreakMode = .byTruncatingTail
    let attributes: [NSAttributedString.Key: Any] = [.font: font, .paragraphStyle: paragraph]
    label.font = font
    label.numberOfLines = 0
    label.lineBreakMode = .byTruncatingTail
    let size = CGSize(width: width, height: .greatestFiniteMagnitude)
    return texts.map { text in
      label.attributedText = NSAttributedString(string: text, attributes: attributes)
      return Double(label.sizeThatFits(size).height)
    }
  }

  func hasLaunchArgument(name: String) throws -> Bool {
    return ProcessInfo.processInfo.arguments.contains(name)
  }

  func writeDocument(name: String, contents: String) throws {
    let directory = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    try contents.write(to: directory.appendingPathComponent(name), atomically: true, encoding: .utf8)
  }
}
