#!/bin/sh
set -eu

cd /opt/voiko

new_tag=${1:-}
case "$new_tag" in
  ''|*[!a-f0-9]*)
    echo "Usage: $0 <git-commit-sha>" >&2
    exit 2
    ;;
esac

previous_tag=''
if [ -f .deployed-tag ]; then
  previous_tag=$(cat .deployed-tag)
fi

deploy_tag() {
  IMAGE_TAG=$1
  export IMAGE_TAG
  docker compose config --quiet
  docker compose pull
  docker compose up -d --remove-orphans --wait --wait-timeout 120
}

public_healthcheck() {
  attempt=1
  while [ "$attempt" -le 24 ]; do
    if curl --fail --silent --show-error --max-time 8 \
      https://voiko-x2.ru/api/health >/dev/null; then
      return 0
    fi
    attempt=$((attempt + 1))
    sleep 5
  done
  return 1
}

echo "Deploying image tag $new_tag"
if deploy_tag "$new_tag" && public_healthcheck; then
  printf '%s\n' "$new_tag" > .deployed-tag.tmp
  mv .deployed-tag.tmp .deployed-tag
  docker image prune --force --filter 'until=168h' >/dev/null
  echo "Deployment $new_tag is healthy"
  exit 0
fi

echo "Deployment $new_tag failed" >&2
docker compose ps >&2 || true
docker compose logs --tail=100 app caddy >&2 || true

if [ -n "$previous_tag" ] && [ "$previous_tag" != "$new_tag" ]; then
  echo "Rolling back to $previous_tag" >&2
  deploy_tag "$previous_tag"
  public_healthcheck
fi

exit 1

