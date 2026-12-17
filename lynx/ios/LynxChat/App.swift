import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    _ = LynxEnv.sharedInstance()
    return true
  }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
    guard let scene = scene as? UIWindowScene else { return }
    let w = UIWindow(windowScene: scene)
    w.rootViewController = ChatViewController()
    w.makeKeyAndVisible()
    window = w
  }
}

/// One full-screen LynxView. Its bottom follows the keyboard (the page itself has no keyboard handling),
/// and the page draws under the status bar and home indicator itself, from the insets passed in globalProps.
final class ChatViewController: UIViewController {
  private var lynxView: LynxView!
  private var loaded = false

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor(red: 0xEF / 255, green: 0xEA / 255, blue: 0xE2 / 255, alpha: 1)
    lynxView = LynxView { builder in
      builder.config = LynxConfig(provider: nil)
      builder.screenSize = UIScreen.main.bounds.size
      builder.fontScale = 1.0
    }
    lynxView.layoutWidthMode = .exact
    lynxView.layoutHeightMode = .exact
    lynxView.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(lynxView)
    view.keyboardLayoutGuide.usesBottomSafeArea = false
    NSLayoutConstraint.activate([
      lynxView.topAnchor.constraint(equalTo: view.topAnchor),
      lynxView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      lynxView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
      lynxView.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
    ])
  }

  // Safe-area insets are known here, before the first frame is committed.
  override func viewIsAppearing(_ animated: Bool) {
    super.viewIsAppearing(animated)
    guard !loaded else { return }
    loaded = true
    let size = view.bounds.size
    lynxView.preferredLayoutWidth = size.width
    lynxView.preferredLayoutHeight = size.height
    lynxView.frame = view.bounds
    let insets = view.safeAreaInsets
    lynxView.updateGlobalProps(with: [
      "assets": Bundle.main.bundleURL.appendingPathComponent("assets").absoluteString + "/",
      // the conversation, shipped unchanged as a file and parsed by the page (PROMPT.md rule 1)
      "messages": try! String(contentsOf: Bundle.main.url(forResource: "messages", withExtension: "json")!, encoding: .utf8),
      "top": insets.top,
      "bottom": insets.bottom,
    ])
    let url = Bundle.main.url(forResource: "main.lynx", withExtension: "bundle")!
    lynxView.loadTemplate(try! Data(contentsOf: url), withURL: "main.lynx.bundle")
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    guard loaded else { return }
    let size = lynxView.bounds.size
    if size.width != lynxView.preferredLayoutWidth || size.height != lynxView.preferredLayoutHeight {
      lynxView.updateViewport(withPreferredLayoutWidth: size.width, preferredLayoutHeight: size.height)
    }
  }
}
