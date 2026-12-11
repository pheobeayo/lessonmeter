#!/usr/bin/env bash
# One-time setup for both Fiber nodes: config files and keys.
# Run from the deploy/ folder before the first `docker compose up`.
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f .env ]; then
  echo "Create deploy/.env first: cp .env.example .env, then fill it in." >&2
  exit 1
fi
set -a; . ./.env; set +a
IMAGE="${FIBER_IMAGE:-nervos/fiber:0.10.1}"
TEMPLATE=/usr/local/share/fiber/config/testnet/config.yml

docker pull "$IMAGE"

for node in tutor student; do
  mkdir -p "data/$node/ckb"
  if [ ! -f "data/$node/config.yml" ]; then
    if ! docker run --rm --entrypoint cat "$IMAGE" "$TEMPLATE" > "data/$node/config.yml"; then
      rm -f "data/$node/config.yml"
      echo "Couldn't read $TEMPLATE from $IMAGE." >&2
      echo "Copy config/testnet/config.yml from the fiber repo (same version) to deploy/data/$node/config.yml and re-run." >&2
      exit 1
    fi
  fi
done

# The student node shares the network namespace with the tutor, so it needs its own ports.
sed -i 's#/ip4/0.0.0.0/tcp/8228#/ip4/0.0.0.0/tcp/8238#; s#127.0.0.1:8227#127.0.0.1:8237#' data/student/config.yml
grep -q '/tcp/8238' data/student/config.yml && grep -q '127.0.0.1:8237' data/student/config.yml || {
  echo "Couldn't set the student node's ports in data/student/config.yml. Edit fiber.listening_addr (8238) and rpc.listening_addr (127.0.0.1:8237) by hand." >&2
  exit 1
}

docker compose build api
echo
for node in tutor student; do
  addr=$(docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD/data:/data" lessonmeter-api \
    ./node_modules/.bin/tsx scripts/node-key.ts "/data/$node" | tail -n 1)
  echo "$node node address: $addr"
done

cat <<EOF

Next:
  1. Fund BOTH addresses at https://faucet.nervos.org/ (the student needs the most: it funds the channel).
  2. docker compose up -d
  3. docker compose exec api npm run open-channel -- 1000
  4. docker compose exec api npm run check-nodes -- 1
EOF
