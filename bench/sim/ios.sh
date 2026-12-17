#!/bin/zsh
# iOS Simulator runs of the iPhone bench: same XCUITest scenarios (../ui), screen recorded with simctl instead of USB capture.
#   UDID=<simulator> ./ios.sh launch|top|idle <app...>      app = rn | lynx (| exact | nitro)
# Results go to ../runs/sim-ios-*. Needs the ui/ project built for the simulator (see README) into ../build-sim.
cd "${0:A:h}"
udid=${UDID:?set UDID to the booted simulator}
py=${PYTHON:-python3}
mkdir -p ../runs
bid() { case $1 in rn) echo com.magrinj.rn;; exact) echo fr.magrin.chatbench;; nitro) echo fr.magrin.nitrochat;; lynx) echo fr.magrin.lynxchat;; esac }
t() { (cd ../ui && env TEST_RUNNER_STRICT_TOP=1 TEST_RUNNER_BENCH_APP=$1 TEST_RUNNER_ITER=$2 xcodebuild -project Bench.xcodeproj -scheme Bench \
  -destination id=$udid -derivedDataPath ../build-sim test-without-building -only-testing:BenchUITests/BenchTests/$3 2>&1) \
  | grep -E "measured|error:|BENCH" ; }
rec() { xcrun simctl io $udid recordVideo --codec h264 --force $1 >/dev/null 2>&1 & echo $!; }
what=$1; shift
for a in "$@"; do case $what in
  launch)   # Apple's launch metric (first frame, 10 warm launches), then 5 recorded launches for content timings
    echo "== $a launch metric"; t $a 10 testLaunchFirstFrame
    f=../runs/sim-ios-launch-$a; p=$(rec $f.mp4); sleep 2
    t $a 5 testLaunchForVideo; kill -INT $p; wait $p 2>/dev/null; sleep 1
    $py frames.py $f.mp4 $f.csv && $py launch.py $f.csv 8 --sim ;;
  robot)    # PROTOCOL.md's robot: one fling of 500 pt at 8,000 pt/s every 0.17 s for 25 s, from the newest message;
            # recorded, then followed frame by frame by ../track.py (message 1, stops, readable frames, jumps)
    for r in $(seq ${RUNS:-3}); do f=../runs/sim-ios-robot-$a-$r; p=$(rec $f.mp4); sleep 1
      (cd ../ui && env TEST_RUNNER_BENCH_APP=$a TEST_RUNNER_ROBOT_SECONDS=25 TEST_RUNNER_ROBOT_PERIOD=0.17 TEST_RUNNER_ROBOT_OLDEST=1 \
        xcodebuild -project Bench.xcodeproj -scheme Bench -destination id=$udid -derivedDataPath ../build-sim test-without-building \
        -only-testing:BenchUITests/BenchTests/testRobotStream 2>&1) | grep -E "BENCH|error:"
      kill -INT $p; wait $p 2>/dev/null; sleep 1
      $py ../track.py $f.mp4 | tail -1; done ;;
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
