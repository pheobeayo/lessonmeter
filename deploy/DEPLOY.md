# Deploying LessonMeter

```
Browser ──HTTPS──▶ Vercel (frontend/)
   │
   └──HTTPS──▶ VPS ─ Caddy :443 ─▶ API :4000 ─▶ tutor node RPC   127.0.0.1:8227
                                            └─▶ student node RPC 127.0.0.1:8237
               tutor node P2P :8228 (public)  ◀──▶ CKB testnet
```

The API and both Fiber nodes run on one small VPS with Docker. The frontend runs on Vercel.
Node RPC ports never leave the server.

## 1. Server

- Ubuntu 24.04, 2 GB RAM or more, any provider.
- Open inbound ports **22, 80, 443, 8228** in the provider's firewall.
- Install Docker: `curl -fsSL https://get.docker.com | sh`

## 2. Configure

```bash
git clone https://github.com/pheobeayo/lessonmeter.git
cd lessonmeter/deploy
cp .env.example .env
nano .env
```

- `TUTOR_KEY_PASSWORD` / `STUDENT_KEY_PASSWORD`: long random strings (`openssl rand -hex 24`). Store them somewhere safe.
- `API_DOMAIN`: no domain needed. Use your server IP with dashes: `api-203-0-113-5.sslip.io`.
- `CORS_ORIGINS`: your Vercel URL. Put a placeholder for now and update it in step 6.
- Check `FIBER_IMAGE` matches a tag on https://hub.docker.com/r/nervos/fiber/tags.

## 3. Create the nodes

```bash
./init.sh
```

This writes each node's `config.yml` (the student node gets ports 8238/8237), creates their keys,
and prints two `ckt1…` addresses.

**Fund both addresses** at https://faucet.nervos.org/. The student funds the channel, so give it the most.
Wait until the faucet transactions confirm.

## 4. Start

```bash
docker compose up -d --build
docker compose logs -f tutor-node student-node   # Ctrl+C when both are running
curl https://$(grep ^API_DOMAIN .env | cut -d= -f2)/health
```

`/health` should show both nodes with `"ok": true`. The first HTTPS request can take ~30 s while Caddy gets a certificate.

## 5. Open the channel and test a payment

```bash
docker compose exec api npm run open-channel -- 1000   # student locks 1000 CKB; waits for ChannelReady
docker compose exec api npm run check-nodes -- 1        # pays 1 CKB end to end
```

`status=Success` means real Fiber payments work.

## 6. Frontend on Vercel

1. Import `pheobeayo/lessonmeter` at https://vercel.com/new.
2. Set **Root Directory** to `frontend`.
3. Add the environment variable `NEXT_PUBLIC_API_URL=https://<API_DOMAIN>`.
4. Deploy, then put the Vercel URL in `CORS_ORIGINS` on the server and run `docker compose up -d api`.

## Recording the demo

Set `TICK_SECONDS=10` in `.env`, run `docker compose up -d api`, and start a session. Set it back to 60 afterwards.

## Day-to-day

| Task | Command |
|---|---|
| Logs | `docker compose logs -f api` |
| Update after `git pull` | `docker compose up -d --build api` |
| Node info | `docker compose exec tutor-node fnn-cli info` |
| Restart everything | `docker compose restart` |

## Things to know

- Sessions live in the API's memory. Restarting `api` clears the session list (payments stay on the nodes).
- `deploy/data/` holds the node keys (encrypted after first start) and channel state. Back it up and never commit it.
- If `init.sh` can't read the config template from the image, copy `config/testnet/config.yml` from the
  fiber repo at the same version into `data/tutor/` and `data/student/`, then re-run it.
- If `open-channel` can't find the tutor's peer ID, pass the address yourself:
  `npm run open-channel -- 1000 /ip4/127.0.0.1/tcp/8228/p2p/<peer id from fnn-cli info>`.
