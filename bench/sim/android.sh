#!/bin/zsh
# Android emulator runs of the same scenarios, driven with adb (there is no XCUITest on Android).
#   ANDROID_SERIAL=<emulator> ./android.sh launch|top|idle <app...>      app = rn | lynx
# Results go to ../runs/sim-android-*.
cd "${0:A:h}"
: ${ANDROID_SERIAL:?set ANDROID_SERIAL}
py=${PYTHON:-python3}
mkdir -p ../runs
pkg() { case $1 in rn) echo com.magrinj.rn;; lynx) echo fr.magrin.lynxchat;; esac }
act() { echo $(pkg $1)/.MainActivity; }
sh_() { adb shell "$@" | tr -d '\r'; }
recstart() { adb shell "rm -f /sdcard/rec.mp4; screenrecord --bit-rate 8000000 --time-limit ${1:-180} /sdcard/rec.mp4" >/dev/null 2>&1 & echo $!; }
recstop() { adb shell pkill -INT screenrecord; wait $1 2>/dev/null; sleep 1; adb pull /sdcard/rec.mp4 $2 >/dev/null; }
# message 1 on screen: messages 1, 2 and 3 together, as in the XCUITest (accessibility tree)
atTop() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; local x=$(adb shell cat /sdcard/ui.xml)
  [[ $x == *"J'ai hâte"* && $x == *"Vas-y fonce"* && $x == *"Il fait super beau aujourd"* ]]; }
size=($(sh_ wm size | awk -F'[ x]' '{print $(NF-1), $NF}')); W=${size[1]}; H=${size[2]}
what=$1; shift
for a in "$@"; do case $what in
  launch)   # 10 launches after the process is killed (activity manager's TotalTime = first frame), then 5 recorded ones
    echo "== $a am start -W"
    v=(); for i in {1..10}; do sh_ am force-stop $(pkg $a); sleep 1
      v+=($(sh_ am start -W -n $(act $a) | awk '/TotalTime/ {print $2}')); sleep 3; done
    echo "first frame ms: $v  median $(printf '%s\n' $v | sort -n | awk '{a[NR]=$1} END {print (a[int((NR+1)/2)]+a[int(NR/2)+1])/2}')"
    f=../runs/sim-android-launch-$a; p=$(recstart 60); sleep 2
    for i in {1..5}; do sh_ am force-stop $(pkg $a); sh_ input keyevent HOME; sleep 2.5; sh_ am start -n $(act $a) >/dev/null; sleep 4; done
    sh_ am force-stop $(pkg $a); sh_ input keyevent HOME; recstop $p $f.mp4
    $py frames.py $f.mp4 $f.csv && $py launch.py $f.csv ${REF:-0.9} ;;
  top)      # bursts of 40 fast flings (one `input swipe` each, finger 30 ms over 55 % of the screen), until message 1
    for r in 1 2 3; do f=../runs/sim-android-top-$a-$r
      sh_ am force-stop $(pkg $a); sh_ am start -W -n $(act $a) >/dev/null; sleep 3
      sh_ dumpsys gfxinfo $(pkg $a) reset >/dev/null; p=$(recstart 180)
      n=0; reached=no; t0=$(date +%s)
      while (( n < ${MAXFLINGS:-800} )); do
        adb shell "for i in \$(seq 40); do input swipe $((W/2)) $((H*25/100)) $((W/2)) $((H*80/100)) 30; done"; n=$((n+40))
        sleep 0.5; if atTop; then reached=yes; break; fi
      done
      echo "BENCH burst app=$a flings=$n reached=$reached seconds=$(( $(date +%s) - t0 ))"
      recstop $p $f.mp4
      sh_ dumpsys gfxinfo $(pkg $a) | grep -E "Total frames rendered|Janky frames|50th|90th|99th" | tr '\n' ' '; echo
      $py frames.py $f.mp4 $f.csv && $py gaps.py $f.csv; done ;;
  idle)     # 75 s at the bottom: CPU between 15 s and 75 s (utime+stime), PSS at 10, 35 and 75 s
    for r in 1 2; do
      sh_ am force-stop $(pkg $a); sleep 1; sh_ am start -W -n $(act $a) >/dev/null; pid=$(sh_ pidof $(pkg $a))
      cpu() { sh_ cat /proc/$pid/stat | awk '{print $14+$15}'; }
      pss() { sh_ dumpsys meminfo $pid | awk '/TOTAL PSS:/ {print int($3/1024) " MB"; exit} /^ *TOTAL / {print int($2/1024) " MB"; exit}'; }
      sleep 10; m10=$(pss); sleep 5; c0=$(cpu); sleep 20; m35=$(pss); sleep 40; c1=$(cpu); m75=$(pss)
      echo "idle $a run $r: CPU $(echo "scale=1; ($c1-$c0)/60" | bc) %  PSS $m10 @10s, $m35 @35s, $m75 @75s"
    done; sh_ am force-stop $(pkg $a) ;;
esac; done
