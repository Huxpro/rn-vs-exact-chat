#!/bin/zsh
# iOS Simulator runs of the iPhone bench: same XCUITest scenarios (../ui), screen recorded with simctl instead of USB capture.
#   UDID=<simulator> ./ios.sh launch|top|idle <app...>      app = rn | lynx (| exact | nitro)
# Results go to ../runs/sim-ios-*. Needs the ui/ project built for the simulator (see README) into ../build-sim,
# and SIM_HELPER (see simrec.py).
cd "${0:A:h}"
udid=${UDID:?set UDID to the booted simulator}
py=${PYTHON:-python3}
mkdir -p ../runs
bid() { case $1 in rn) echo com.magrinj.rn;; exact) echo fr.magrin.chatbench;; nitro) echo fr.magrin.nitrochat;; lynx) echo fr.magrin.lynxchat;; esac }
t() { (cd ../ui && env TEST_RUNNER_STRICT_TOP=1 TEST_RUNNER_BENCH_APP=$1 TEST_RUNNER_ITER=$2 xcodebuild -project Bench.xcodeproj -scheme Bench \
  -destination id=$udid -derivedDataPath ../build-sim test-without-building -only-testing:BenchUITests/BenchTests/$3 2>&1) \
  | grep -E "measured|error:|BENCH" ; }
rec() { xcrun simctl io $udid recordVideo --codec h264 --force $1 >/dev/null 2>&1 & echo $!; }
# Accessibility off, as on a phone without VoiceOver & co. Any accessibility query (the device helper's describe-ui, idb,
# AXe) turns it on and it stays on; then every app loads the accessibility runtime (dozens of .axbundle) at launch: about
# 1.5 s more before its first frame (../results/sim/launch-ax.txt). Launches are timed with simctl, not through XCTest.
ax() { for k in AccessibilityEnabled ApplicationAccessibilityEnabled; do xcrun simctl spawn $udid defaults write com.apple.Accessibility $k -bool false; done; }
ax
what=$1; shift
for a in "$@"; do case $what in
  launch)   # 5 launches from the home screen with simctl launch (not XCTest, see above), recorded by simrec.py;
            # first frame by floor.py's rule, messages visible / screen complete by launch.py
    b=$(bid $a); f=../runs/sim-ios-launch-$a-${ROUND:-0}; xcrun simctl terminate $udid $b 2>/dev/null
    $py simrec.py $udid $f.mp4 record 48 >/dev/null & p=$!; sleep 3
    for i in {1..5}; do xcrun simctl launch $udid $b >/dev/null; sleep 6; xcrun simctl terminate $udid $b; sleep 3; done; wait $p
    $py frames.py $f.mp4 $f.csv && $py launch.py $f.csv 8 --sim ;;
  robot)    # PROTOCOL.md's robot: one fling of 500 pt in 62 ms every 0.17 s for 25 s, from the newest message, sent
            # and recorded through the device helper (simrec.py), then followed frame by frame by ../track.py
    for r in $(seq ${RUNS:-3}); do f=../runs/sim-ios-robot-$a-$((${ROUND:-0}+r))
      xcrun simctl terminate $udid $(bid $a) 2>/dev/null; sleep 1; xcrun simctl launch $udid $(bid $a) >/dev/null; sleep 4
      $py simrec.py $udid $f.mp4 robot 25 0.17 | grep BENCH
      xcrun simctl terminate $udid $(bid $a)
      [ -n "$NOTRACK" ] || $py ../track.py $f.mp4 --step ${STEP:-2} | tail -1; done ;;
  top)      # robot fast scroll to message 1 (3 runs); prints flings, seconds and the oldest message reached
    for r in 1 2 3; do t $a 1 testBurstToTop; done ;;
  idle)     # 75 s at the bottom, one message per second: CPU between 15 s and 75 s, footprint at 10, 35 and 75 s
    for r in 1 2; do
      xcrun simctl terminate $udid $(bid $a) 2>/dev/null; sleep 1
      pid=$(xcrun simctl launch $udid $(bid $a) | awk '{print $NF}')
      cpu() { ps -p $pid -o cputime= | awk -F: '{print $1*60+$2}'; }
      mem() { footprint -p $pid 2>/dev/null | awk '/phys_footprint:/ {print $2, $3; exit}'; }
      sleep 10; m10=$(mem); sleep 5; c0=$(cpu); sleep 20; m35=$(mem); sleep 40; c1=$(cpu); m75=$(mem)
      echo "idle $a run $r: CPU $(echo "scale=1; 100*($c1-$c0)/60" | bc) %  footprint $m10 @10s, $m35 @35s, $m75 @75s"
      xcrun simctl terminate $udid $(bid $a)
    done ;;
esac; done
