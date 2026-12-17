#!/bin/zsh
# One measuring session on both simulators, the four apps alternating in every scenario (the order turns between
# rounds). Needs UDID, ANDROID_SERIAL, SIM_HELPER and PYTHON (see README). Logs to ../runs/sim-session-*.log.
# Robot passes are only recorded here; ../track.py reads them all at the end, so its text recognition (heavy on the
# Mac) never runs during a measurement.
cd "${0:A:h}"
: ${UDID:?} ${ANDROID_SERIAL:?} ${SIM_HELPER:?}
export PYTHON=${PYTHON:-python3} NOTRACK=1
log=../runs/sim-session-$(date +%Y%m%d-%H%M)
mkdir -p ../runs
{
  echo "== $(date) load: $(uptime | sed 's/.*load averages: //')"
  if [ "$ONLY" != android ]; then
  ROUND=0 ./ios.sh launch rn exact nitro lynx;  ROUND=1 ./ios.sh launch lynx nitro exact rn
  k=0; for o in "rn exact nitro lynx" "lynx rn exact nitro" "nitro lynx rn exact"; do RUNS=1 ROUND=$k ./ios.sh robot ${=o}; k=$((k+1)); done
  ./ios.sh idle exact nitro lynx rn
  fi
  echo "== $(date) load: $(uptime | sed 's/.*load averages: //')"
  if [ "$ONLY" != ios ]; then
  ROUND=0 ./android.sh launch rn exact nitro lynx;  ROUND=1 ./android.sh launch lynx nitro exact rn
  k=0; for o in "rn exact nitro lynx" "lynx rn exact nitro" "nitro lynx rn exact"; do RUNS=1 ROUND=$k ./android.sh robot ${=o}; k=$((k+1)); done
  ./android.sh idle exact nitro lynx rn
  fi
  echo "== $(date) load: $(uptime | sed 's/.*load averages: //')"
} 2>&1 | tee $log.log
for f in ../runs/sim-${ONLY:-*}-robot-*.mp4; do $PYTHON ../track.py $f --step ${STEP:-2} | tail -1; done 2>&1 | tee $log.track.log
