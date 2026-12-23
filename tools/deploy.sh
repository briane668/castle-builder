#!/bin/sh
# Push the committed HEAD to main and wait for GitHub Pages. Needs git and gh.
set -e
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first"; exit 1; }
git fetch -q origin main
git merge-base --is-ancestor origin/main HEAD || { echo "main has newer commits. Merge origin/main first"; exit 1; }
git push -q origin HEAD:main
sha=$(git rev-parse HEAD)
repo=$(git remote get-url origin | sed -E 's#\.git$##; s#.*[/:]([^/:]+/[^/]+)$#\1#')
state=
for _ in $(seq 24); do
  state=$(gh api "repos/$repo/actions/runs?head_sha=$sha&per_page=1" --jq '.workflow_runs[0]|"\(.status) \(.conclusion)"')
  case $state in completed*) break;; esac
  sleep 5
done
echo "Pages $(git rev-parse --short HEAD): $state"
[ "$state" = "completed success" ]
