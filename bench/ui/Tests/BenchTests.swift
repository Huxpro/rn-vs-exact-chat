import XCTest
import ObjectiveC

// XCUITest waits for the app to go idle before every gesture. A chat with a message arriving each second is
// never idle, so flings came ~4 s apart. This turns that wait off (both selector spellings Xcode has used),
// so gestures follow each other as fast as a finger can. Gesture speed itself is unchanged.
private let noQuiescence: Void = {
  guard let cls = NSClassFromString("XCUIApplicationProcess") else { return }
  for name in ["waitForQuiescenceIncludingAnimationsIdle:", "waitForQuiescenceIncludingAnimationsIdle:isPreEvent:"] {
    guard let m = class_getInstanceMethod(cls, NSSelectorFromString(name)) else { continue }
    let block: @convention(block) (AnyObject, Bool, Bool) -> Void = { _, _, _ in }
    method_setImplementation(m, imp_implementationWithBlock(block))
  }
}()

// One scenario set, run against either app: TEST_RUNNER_BENCH_APP=rn|exact|nitro|lynx on the xcodebuild line.
// Nothing here knows how either app is built: it only touches the screen, as a person would.
private let env = ProcessInfo.processInfo.environment
private let which = env["BENCH_APP"] ?? "rn"
private let bundle = ["exact": "fr.magrin.chatbench", "nitro": "fr.magrin.nitrochat", "lynx": "fr.magrin.lynxchat"][which] ?? "com.magrinj.rn"
private func num(_ k: String, _ d: Double) -> Double { env[k].flatMap(Double.init) ?? d }

// A burst of flings sent to the device as ONE synthesized touch event (XCTest's own event record, the private
// API its gestures are built on), so the flings are timed exactly and nothing runs between them.
// Each fling: finger down at y=fromY, straight move to y=toY in `travel / velocity` s, lift, next one `every` s later.
private func flingBurst(count: Int, velocity: Double, every: Double, fromY: Double = 250, toY: Double = 750, x: Double = 200, wait: Bool = true) {
  typealias InitRec = @convention(c) (AnyObject, Selector, NSString, Int) -> AnyObject
  typealias InitPath = @convention(c) (AnyObject, Selector, CGPoint, Double) -> AnyObject
  typealias Move = @convention(c) (AnyObject, Selector, CGPoint, Double) -> Void
  typealias Lift = @convention(c) (AnyObject, Selector, Double) -> Void
  typealias Add = @convention(c) (AnyObject, Selector, AnyObject) -> Void
  func imp<T>(_ obj: AnyObject, _ sel: String, _: T.Type) -> (T, Selector) {
    let s = NSSelectorFromString(sel)
    return (unsafeBitCast(obj.method(for: s), to: T.self), s)
  }
  let recCls: AnyObject = NSClassFromString("XCSynthesizedEventRecord")!
  let pathCls: AnyObject = NSClassFromString("XCPointerEventPath")!
  let recAlloc = recCls.perform(NSSelectorFromString("alloc"))!.takeUnretainedValue()
  let (initRec, sRec) = imp(recAlloc, "initWithName:interfaceOrientation:", InitRec.self)
  let rec = initRec(recAlloc, sRec, "flings" as NSString, 1)
  let dur = abs(toY - fromY) / velocity
  for i in 0..<count {
    let t = Double(i) * every
    let pAlloc = pathCls.perform(NSSelectorFromString("alloc"))!.takeUnretainedValue()
    let (initPath, sPath) = imp(pAlloc, "initForTouchAtPoint:offset:", InitPath.self)
    let path = initPath(pAlloc, sPath, CGPoint(x: x, y: fromY), t)
    let (move, sMove) = imp(path, "moveToPoint:atOffset:", Move.self)
    // a few intermediate points so the velocity the OS reads at lift-off is the intended one
    for k in 1...6 { move(path, sMove, CGPoint(x: x, y: fromY + (toY - fromY) * Double(k) / 6), t + dur * Double(k) / 6) }
    let (lift, sLift) = imp(path, "liftUpAtOffset:", Lift.self)
    lift(path, sLift, t + dur)
    let (add, sAdd) = imp(rec, "addPointerEventPath:", Add.self)
    add(rec, sAdd, path)
  }
  let synth = (XCUIDevice.shared as AnyObject).perform(NSSelectorFromString("eventSynthesizer"))!.takeUnretainedValue()
  let done = DispatchSemaphore(value: 0)
  let completion: @convention(block) (Bool, NSError?) -> Void = { ok, err in
    if !ok { print("BENCH synth error \(String(describing: err))") }
    done.signal()
  }
  typealias Synth = @convention(c) (AnyObject, Selector, AnyObject, Any) -> Void
  let (synthesize, sSynth) = imp(synth, "synthesizeEvent:completion:", Synth.self)
  let t0 = Date()
  synthesize(synth, sSynth, rec, completion)
  if wait {
    done.wait()
    // On a device the completion comes once the whole record has played. In the iOS Simulator it comes right away
    // and the record plays on its own; wait for it, or the next burst lands on top of this one.
    let total = Double(count - 1) * every + dur
    let left = total - Date().timeIntervalSince(t0)
    if left > 0 { Thread.sleep(forTimeInterval: left) }
  }
}

final class BenchTests: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: bundle)

  override func setUp() { continueAfterFailure = true; _ = noQuiescence }

  private func opts(_ n: Int, manual: Bool = false) -> XCTMeasureOptions {
    let o = XCTMeasureOptions()
    o.iterationCount = n
    if manual { o.invocationOptions = [.manuallyStart, .manuallyStop] }
    return o
  }

  // NOLAUNCH: Instruments launched the app (so its trace covers the whole run); just bring it forward.
  private func freshLaunch(settle: Double = 3) {
    if env["NOLAUNCH"] != nil { app.activate(); Thread.sleep(forTimeInterval: settle); return }
    app.terminate()
    app.launch()
    Thread.sleep(forTimeInterval: settle)
  }

  /// One upward fling: the finger travels down the transcript at `velocity` points/s and lets go.
  private func fling(_ velocity: Double, down: Bool = false) {
    let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: down ? 0.75 : 0.25))
    let to = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: down ? 0.25 : 0.75))
    from.press(forDuration: 0.01, thenDragTo: to, withVelocity: XCUIGestureVelocity(rawValue: velocity), thenHoldForDuration: 0)
  }

  private func text(_ s: String) -> XCUIElement {
    app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", s)).firstMatch
  }

  /// The oldest message on screen, read like a person would: the visible texts, top to bottom, matched as a run of
  /// three consecutive text messages in data/messages.json (bundled with the tests). Phrases repeat across the
  /// conversation, a run of three doesn't. nil when nothing matches (photos only, or the screen is moving).
  private func oldestVisibleId() -> Int? {
    guard let url = Bundle(for: BenchTests.self).url(forResource: "messages", withExtension: "json"),
          let data = try? Data(contentsOf: url),
          let all = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return nil }
    let texts = all.compactMap { m -> (Int, String)? in
      guard m["type"] as? String == "text", let t = m["text"] as? String, let id = m["id"] as? Int else { return nil }
      return (id, t)
    }
    // one snapshot of the whole tree: rows come and go every second, element-by-element queries race them
    guard let root = try? app.snapshot() else { return nil }
    var found: [(CGFloat, String)] = []
    func walk(_ e: XCUIElementSnapshot) {
      if !e.label.isEmpty { found.append((e.frame.minY, e.label)) }
      e.children.forEach(walk)
    }
    walk(root)
    let known = Set(texts.map(\.1))
    // a bubble's label is its text, then the transparent timestamp that reserves room for the visible one
    let time = try! NSRegularExpression(pattern: "\\s+\\d\\d:\\d\\d\\s*$")
    var seen: [String] = []
    for (_, l) in found.sorted(by: { $0.0 < $1.0 }) {
      let t = time.stringByReplacingMatches(in: l, range: NSRange(l.startIndex..., in: l), withTemplate: "")
      if known.contains(t), seen.last != t { seen.append(t) }
    }
    guard seen.count >= 3 else { return nil }
    for s in 0...(seen.count - 3) {
      for i in 0...(texts.count - 3) where texts[i].1 == seen[s] && texts[i + 1].1 == seen[s + 1] && texts[i + 2].1 == seen[s + 2] {
        return texts[i].0
      }
    }
    return nil
  }

  /// Messages 1, 2 and 3 on screen together: that run occurs nowhere else in the 10,000.
  private var atMessageOne: Bool {
    guard text("J'ai hâte").exists && text("Vas-y fonce").exists && text("Il fait super beau aujourd").exists else { return false }
    // The three phrases also come back together elsewhere in the conversation, and an app may keep off-screen rows in
    // its accessibility tree: confirm with the on-screen order (messages 1, 2, 3 in a row).
    return env["STRICT_TOP"] == nil || oldestVisibleId() == 1
  }

  // Launch to first frame, Apple's own launch metric (warm: the binary is already in memory).
  func testLaunchFirstFrame() {
    measure(metrics: [XCTApplicationLaunchMetric()], options: opts(Int(num("ITER", 10)))) { app.launch() }
  }

  // Launch until the app answers input (main thread free).
  func testLaunchResponsive() {
    measure(metrics: [XCTApplicationLaunchMetric(waitUntilResponsive: true)], options: opts(Int(num("ITER", 10)))) { app.launch() }
  }

  // Launches for the screen recorder: home screen held still, then launch, then 4 s of the app.
  // The recording dates the first frame and the first bubble; this only paces them.
  func testLaunchForVideo() {
    for _ in 0..<Int(num("ITER", 10)) {
      app.terminate()
      XCUIDevice.shared.press(.home)
      Thread.sleep(forTimeInterval: 2.5)
      app.launch()
      Thread.sleep(forTimeInterval: 4)
    }
    app.terminate()
    XCUIDevice.shared.press(.home)
  }

  // Back-to-back flings upward at FLING points/s, no pause, until messages 1–3 are on screen.
  // Hitches, CPU and memory cover the flings only. Checks for the top run every CHECK flings.
  func testFlingToTop() {
    let v = num("FLING", 8000), check = Int(num("CHECK", 25)), maxFlings = Int(num("MAXFLINGS", 400))
    measure(metrics: [XCTOSSignpostMetric.scrollingAndDecelerationMetric, XCTCPUMetric(application: app),
                      XCTMemoryMetric(application: app), XCTClockMetric()],
            options: opts(Int(num("ITER", 3)), manual: true)) {
      freshLaunch()
      var n = 0, reached = false
      let t0 = Date()
      startMeasuring()
      while n < maxFlings {
        for _ in 0..<check { fling(v); n += 1 }
        Thread.sleep(forTimeInterval: 0.8)
        if atMessageOne { reached = true; break }
      }
      stopMeasuring()
      print(String(format: "BENCH fling app=%@ velocity=%.0f flings=%d reached=%@ seconds=%.1f", which, v, n, reached ? "yes" : "no", Date().timeIntervalSince(t0)))
      XCTAssertTrue(reached, "message 1 not reached after \(n) flings")
    }
  }

  // From the newest message to message 1 in bursts of BURSTN flings (FLING points/s, one every EVERY s).
  // Between bursts it only checks whether messages 1-3 are on screen. Prints flings sent and wall time.
  func testBurstToTop() {
    freshLaunch()
    let per = Int(num("BURSTN", 40)), v = num("FLING", 8000), every = num("EVERY", 0.25)
    var n = 0, reached = false
    let t0 = Date()
    while n < Int(num("MAXFLINGS", 800)) {
      flingBurst(count: per, velocity: v, every: every); n += per
      Thread.sleep(forTimeInterval: 0.5)
      if atMessageOne { reached = true; break }
    }
    let secs = Date().timeIntervalSince(t0)
    Thread.sleep(forTimeInterval: 2)
    let oldest = reached ? 1 : (oldestVisibleId() ?? -1)
    print(String(format: "BENCH burst app=%@ velocity=%.0f every=%.2f flings=%d reached=%@ seconds=%.1f oldest=%d", which, v, every, n, reached ? "yes" : "no", secs, oldest))
    XCTAssertTrue(reached)
  }

  // Robot scroll of the December re-measure (PROTOCOL.md): the same flings for every app, for ROBOT_SECONDS.
  // One fling (500 pt at FLING points/s) every PERIOD seconds, on the wall clock, so the list glides between two
  // flings as it does under a finger. Nothing is asked of the app while it runs: arrival at message 1 is read from
  // the screen recording afterwards (track.py).
  // Why one fling per synthesized event: when several flings are put in one event, XCTest plays them about 50 ms
  // apart whatever their programmed spacing (checked on recordings). The list then never glides and every app just
  // follows the finger at about 8,000 pt/s, which measures nothing.
  // Experiment: taps on the status bar (iOS's own "scroll to top"), one every TOP_PERIOD seconds for TOP_SECONDS.
  func testStatusBarTop() {
    freshLaunch()
    let total = num("TOP_SECONDS", 30), period = num("TOP_PERIOD", 0.6)
    let spot = app.coordinate(withNormalizedOffset: CGVector(dx: num("TOP_X", 0.15), dy: num("TOP_Y", 0.03)))
    let t0 = Date()
    var k = 0
    while Date().timeIntervalSince(t0) < total {
      let wait = t0.addingTimeInterval(Double(k) * period).timeIntervalSinceNow
      if wait > 0 { Thread.sleep(forTimeInterval: wait) }
      spot.tap()
      k += 1
    }
    print(String(format: "BENCH statusbar app=%@ taps=%d seconds=%.1f", which, k, Date().timeIntervalSince(t0)))
    Thread.sleep(forTimeInterval: 2)
  }

  func testRobotStream() {
    freshLaunch()
    let total = num("ROBOT_SECONDS", 120), v = num("FLING", 8000), period = num("ROBOT_PERIOD", 0.34), per = Int(num("ROBOT_BURST", 1))
    let fromY = num("ROBOT_FROM", 250), toY = num("ROBOT_TO", 750), waitForXCTest = env["ROBOT_NOWAIT"] == nil
    Thread.sleep(forTimeInterval: num("ROBOT_DELAY", 0))  // only for checks that need the app left alone first
    let t0 = Date()
    var k = 0, late = 0
    while Double(k) * period < total {
      let wait = t0.addingTimeInterval(Double(k) * period).timeIntervalSinceNow
      if wait > 0 { Thread.sleep(forTimeInterval: wait) } else if wait < -0.05 { late += 1 }
      flingBurst(count: per, velocity: v, every: 0, fromY: fromY, toY: toY, wait: waitForXCTest)
      k += 1
    }
    let secs = Date().timeIntervalSince(t0)
    print(String(format: "BENCH robot app=%@ flings=%d seconds=%.1f period=%.2f per_event=%d velocity=%.0f late=%d delivered=%.2f flings/s", which, k * per, secs, period, per, v, late, Double(k * per) / secs))
    Thread.sleep(forTimeInterval: 3)  // hold the final screen for the recording
    if env["ROBOT_OLDEST"] != nil { print("BENCH oldest \(oldestVisibleId() ?? -1)") }
  }

  // Prints what oldestVisibleId() reads on the current screen (after FLINGS slow flings up).
  func testOldest() {
    freshLaunch()
    for _ in 0..<Int(num("FLINGS", 0)) { fling(3000) }
    Thread.sleep(forTimeInterval: 2)
    print("BENCH oldest \(oldestVisibleId() ?? -1)")
  }

  // Times FLINGS flings in a row, nothing measured: checks the gesture pace.
  func testFlingPace() {
    freshLaunch(settle: num("WAIT", 3))
    let n = Int(num("FLINGS", 30)), t0 = Date()
    if env["BURST"] != nil { flingBurst(count: n, velocity: num("FLING", 8000), every: num("EVERY", 0.25)) }
    else { for _ in 0..<n { fling(num("FLING", 8000)) } }
    print(String(format: "BENCH pace app=%@ flings=%d seconds=%.2f", which, n, Date().timeIntervalSince(t0)))
  }

  // From the middle of the conversation: type a message and send it.
  func testMiddleTypeSend() {
    measure(metrics: [XCTOSSignpostMetric.scrollingAndDecelerationMetric, XCTCPUMetric(application: app), XCTClockMetric()],
            options: opts(Int(num("ITER", 3)), manual: true)) {
      freshLaunch()
      for _ in 0..<Int(num("UPFLINGS", 15)) { fling(4000) }
      Thread.sleep(forTimeInterval: 2)
      let field = app.textViews.firstMatch.exists ? app.textViews.firstMatch : app.textFields.firstMatch
      let msg = "Bench \(Int.random(in: 1000...9999))"
      startMeasuring()
      field.tap()
      field.typeText(msg)
      app.buttons["Envoyer"].tap()
      let shown = text(msg).waitForExistence(timeout: 5)
      Thread.sleep(forTimeInterval: 1.5)
      stopMeasuring()
      XCTAssertTrue(shown, "sent message not on screen")
    }
  }

  // Idle at the bottom, one message arriving per second: CPU and memory over IDLE seconds.
  func testIdle() {
    measure(metrics: [XCTCPUMetric(application: app), XCTMemoryMetric(application: app)],
            options: opts(Int(num("ITER", 3)), manual: true)) {
      freshLaunch(settle: 5)
      startMeasuring()
      Thread.sleep(forTimeInterval: num("IDLE", 60))
      stopMeasuring()
    }
  }
}
