# LessonMeter

Pay-per-minute tutoring on Fiber Network (CKB). Each minute of a lesson is paid as it starts; when the lesson stops, so does the meter.

> Placeholder README with run instructions only. Replace it with the submission write-up.

## Layout

```
backend/   Express + TypeScript API that drives the tutor and student Fiber nodes
frontend/  Next.js 16 + Tailwind CSS 4 app: landing page, new session, live meter, receipt
deploy/    Docker Compose stack for a VPS: both Fiber nodes, the API and HTTPS
```

## Run locally

Requirements: Node.js 20+.

```bash
# 1. Backend
cd backend
cp .env.example .env        # point TUTOR_RPC_URL / STUDENT_RPC_URL at your fnn nodes
npm install
npm run dev                 # http://localhost:4000

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env.local  # NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                 # http://localhost:3000
```

No Fiber nodes yet? `npm run mock-nodes` in `backend/` starts two fake nodes on the same ports so you can work on the UI.
Don't use them for the demo: real Fiber payments are what's being judged.

See `backend/SETUP.md` for setting up real testnet nodes and opening the channel,
and `deploy/DEPLOY.md` for putting the API and nodes on a server and the frontend on Vercel.

## Tests

```bash
cd backend && npm test
cd frontend && npm run lint && npm run build
```
