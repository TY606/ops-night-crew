#!/bin/bash
# Ops Night Crew official run driver for GitHub Actions. (fixer guard applied)
# The official run is 13 cycles x 30-min intervals = 6.0 h of waiting plus
# per-cycle work, which exceeds the 6-hour GitHub-hosted job cap, so it runs
# as three sequential jobs sharing one runId via the crew's checkpoint/resume.
# The log records run-started / interrupted-checkpoint / run-resumed honestly.
set -u
PART="${1:?usage: official-run.sh <preflight|part1|part2|part3|publish>}"
RUN_ID="${RUN_ID:-run-2026-12-22-official-actions}"
export TIRION_HOME="${TIRION_HOME:-$HOME/.tirion-home}"
export PATH="$HOME/.local/bin:$PATH"

install_tools() {
  set -e
  curl -fsSL https://ollama.com/install.sh | sh
  nohup ollama serve > /tmp/ollama-serve.log 2>&1 &
  for i in $(seq 1 30); do
    if curl -fsS http://127.0.0.1:11434/api/tags; then break; fi
    sleep 2
  done
  curl -fsS http://127.0.0.1:11434/api/tags
  ollama pull qwen2.5:3b
  curl -fsSL https://raw.githubusercontent.com/tirioncode/tirion/main/install.sh | sh -s -- --no-app
  mkdir -p "$TIRION_HOME/config"
  cat > "$TIRION_HOME/config/user-settings.toml" <<'TOML'
[roles]
build = "ollama/qwen2.5:3b"
utility = "ollama/qwen2.5:3b"

[provider_profiles.ollama]
service = "ollama"
base_url = "http://127.0.0.1:11434"
default_build_base_model = "qwen2.5:3b"
default_utility_base_model = "qwen2.5:3b"
TOML
  npm ci --ignore-scripts || npm install --ignore-scripts
  set +e
}

start_heartbeat() {
  mkdir -p runs
  ( while true; do
      echo "[host-heartbeat] $(date -u +%FT%TZ) $PART" | tee -a runs/heartbeat.log
      sleep 300
    done ) &
  HB=$!
}

case "$PART" in
  preflight)
    install_tools || exit 1
    tirion --version
    tirion doctor || true
    tirion providers list || true
    mkdir -p /tmp/smoke && cd /tmp/smoke && git init -q . 2>/dev/null || true
    timeout 300 tirion --prompt "Reply with exactly: OK" || exit 1
    cd "$GITHUB_WORKSPACE" || cd -
    # Diagnostic 1: verifier alone on a seeded workspace, hard-capped.
    timeout 90 node --input-type=module -e "import {seedWorkspace} from './src/seed.mjs'; import {verify} from './src/verifier.mjs'; const ws=await seedWorkspace('/tmp/diag','d1'); console.log('seeded',ws); const g=await verify(ws); console.log('gate pass=',g.pass, JSON.stringify(g.checks.map(c=>c.name+':'+c.pass)));"
    echo "verifier-diag rc=$?"
    # Diagnostic 2: short-validation crew run (local fallback, NOT official)
    # exercises watcher/fixer/verifier/reporter on this host with a hard cap.
    timeout 60 node --input-type=module -e "import {runCrew} from './src/crew.mjs'; const st=await runCrew('/tmp/diag2',{runId:'c1',mode:'short-validation',cycles:1}); console.log('crew-diag status=',st.status,'fixed=',st.fixed.map(f=>f.id).join(','));"
    echo "crew-diag rc=$?"
    timeout 120 node src/cli.mjs run --short --run-id preflight-short-check
    RC=$?
    echo "preflight short-check rc=$RC"
    echo "--- short-check run.log ---"; cat runs/preflight-short-check/run.log 2>/dev/null || echo "(no run.log)"
    echo "--- short-check state.json ---"; cat runs/preflight-short-check/state.json 2>/dev/null || echo "(no state.json)"
    [ "$RC" -eq 0 ] || exit 1
    timeout 300 npm run check-tools || exit 1
    ;;
  part1)
    install_tools || exit 1
    timeout 300 npm run check-tools || exit 1
    start_heartbeat
    node src/cli.mjs run --official --require-tirion --run-id "$RUN_ID" --max-steps 14
    RC=$?
    kill "$HB" 2>/dev/null || true
    head -5 "runs/$RUN_ID/run.log" || true
    cat "runs/$RUN_ID/state.json" || true
    exit $RC
    ;;
  part2)
    install_tools || exit 1
    timeout 300 npm run check-tools || exit 1
    start_heartbeat
    node src/cli.mjs resume --require-tirion --run-id "$RUN_ID" --max-steps 12
    RC=$?
    kill "$HB" 2>/dev/null || true
    tail -5 "runs/$RUN_ID/run.log" || true
    cat "runs/$RUN_ID/state.json" || true
    exit $RC
    ;;
  part3)
    install_tools || exit 1
    timeout 300 npm run check-tools || exit 1
    start_heartbeat
    node src/cli.mjs resume --require-tirion --run-id "$RUN_ID"
    RC=$?
    kill "$HB" 2>/dev/null || true
    tail -10 "runs/$RUN_ID/run.log" || true
    cat "runs/$RUN_ID/state.json" || true
    ls -la "runs/$RUN_ID/" || true
    exit $RC
    ;;
  publish)
    LABEL="${2:-snapshot}"
    git config user.name "nightshift-runner"
    git config user.email "nightshift-runner@users.noreply.github.com"
    git checkout --orphan nightshift-run-logs 2>/dev/null || git checkout nightshift-run-logs
    git rm -rf --cached . >/dev/null 2>&1 || true
    git add -f runs/ || true
    git commit -m "run logs snapshot $LABEL $RUN_ID" || true
    git push -f origin nightshift-run-logs || true
    ;;
  *)
    echo "unknown part: $PART" >&2
    exit 2
    ;;
esac
