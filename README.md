# SwiftParcel — Courier Booking & Tracking

SwiftParcel is a small MERN courier workflow for the ITUE301 Advanced Web Development Frameworks practical. Customers can register, book shipments, see live statuses, and cancel eligible bookings. Delivery agents can advance shipment status and toggle hub operations.

## Features

- Customer registration and sign-in with bcrypt password hashing and one-hour JWTs.
- Customer-only parcel booking, ownership-checked cancellation, and newest-first shipment history.
- Server-calculated standard and express charges.
- Agent desk for advancing one delivery status at a time and managing hub availability.
- 60-second in-memory hub cache and asynchronous booking notification events.
- Responsive React interface with an agent-only lazy-loaded route.

## Technology

React, Vite, React Router, Axios, Context API, CSS, Node.js, Express, MongoDB, Mongoose, bcrypt, jsonwebtoken, node-cache, and Node.js EventEmitter.

## Project structure

```text
frontend/
  src/components/   # NavBar, ParcelCard, ProtectedRoute
  src/context/      # AuthContext
  src/pages/        # Login, booking, history, agent desk
  src/services/     # Axios API client
  src/App.jsx
  src/main.jsx
backend/
  config/           # MongoDB connection and hub cache
  models/           # Customer, Hub, Parcel
  controllers/      # Authentication, hub, and parcel logic
  routes/           # Versioned API routes
  middleware/       # Request log, auth, roles, validation, errors
  events/           # Parcel event emitter
  listeners/        # Asynchronous notification listener
  server.js
  seed.js
README.md
.env.example
.gitignore
```

## MongoDB Atlas setup

1. Create an Atlas cluster and database user, and allow the development machine's IP in Network Access.
2. Copy the connection string from Atlas and replace its database name with `swiftparcel` if desired.
3. Copy the root environment example to the backend directory and set the values locally:

   ```powershell
   cd backend
   Copy-Item ..\.env.example .env
   ```

4. Edit `backend/.env`: set `MONGO_URI` to the Atlas URI and replace `JWT_SECRET` with a long random value. Keep this file private; it is ignored by Git.

For a local MongoDB instance, `mongodb://127.0.0.1:27017/swiftparcel` is a suitable `MONGO_URI`.

## Install and run

Use Node.js 20.18 or later compatible with the installed Vite 6 line. Install each package separately:

```powershell
cd backend
npm install
Copy-Item ..\.env.example .env # first run only; edit .env with your local values
npm run seed
npm run dev
```

In a second terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local # first run only
npm run dev
```

Open `http://localhost:5173`. The backend defaults to `http://localhost:5000`; the frontend API base defaults to `http://localhost:5000/api/v1`.

`backend/.env` uses `PORT`, `MONGO_URI`, `JWT_SECRET`, and optionally `CLIENT_ORIGIN`. `frontend/.env.local` uses `VITE_API_URL`. Placeholder examples are in the root `.env.example` and `frontend/.env.example`; replace local values and never commit real secrets.

The Atlas credentials noted in the initial setup are in the existing ignored `backend/.env`; its contents are intentionally not reproduced here.

## Seed data and agent access

Seed or refresh three named hubs (including one closed hub) with:

```powershell
cd backend
npm run seed
```

The seed script upserts by hub name, so it can be run again without adding duplicate seed hubs.

Public registration always creates a `customer`. To make a registered user an agent for development, update that account manually in MongoDB Atlas Data Explorer (database `swiftparcel`, collection `customers`):

```javascript
db.customers.updateOne(
  { email: "agent@example.com" },
  { $set: { role: "agent" } }
)
```

Sign out and back in so the new role is reflected in the JWT. Never add a public role-promotion route.

## API

All API routes use `/api/v1`. Successful responses have `{ success: true, data }`; errors have `{ success: false, message }`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Register a customer |
| POST | `/auth/login` | Public | Sign in and receive a one-hour JWT |
| GET | `/hubs` | Public | List hubs; reports `X-Cache: MISS` or `HIT` |
| PATCH | `/hubs/:id` | Agent | Toggle hub operational state and invalidate cache |
| POST | `/parcels` | Customer | Validate and book a parcel; returns 201 |
| GET | `/parcels/my` | Customer | List own parcels newest first |
| PATCH | `/parcels/:id/cancel` | Customer owner | Cancel a parcel while it is booked |
| PATCH | `/parcels/:id/status` | Agent | Advance exactly one status step |
| GET | `/parcels` | Agent | List parcels for the operations desk |
| GET | `/health` | Public | API liveness response |

Parcel charge is computed on the server: `round((50 + 20 × weightKg) × multiplier)`, where the multiplier is 1 for standard and 1.5 for express. Client-supplied `charge` is ignored.

## HTTP maturity

**Richardson Maturity Model: Level 2.** The API has resource-oriented URIs, uses HTTP methods for actions, and returns appropriate status codes and JSON representations. It does not provide hypermedia links that guide clients to the next action, so it is not Level 3.

## Lazy-loading evidence

Build with `cd frontend; npm run build`. Vite reports emitted chunk sizes in bytes (kB below is the displayed decimal kB, uncompressed). Record a fresh build after changing code; the baseline was captured from the complete interface while the agent page was imported eagerly, immediately before lazy loading was enabled.

| Build | Main JS bundle | AgentPanel chunk | Gzip values |
| --- | ---: | ---: | --- |
| Before lazy loading (eager AgentPanel) | 344.76 kB | Included in main bundle | Main: 111.58 kB |
| After lazy loading | 341.09 kB | 5.22 kB | Main: 111.17 kB; agent: 1.74 kB |

To observe route loading, open DevTools → Network, select **Slow 3G**, clear the log, and load `/book`. The agent chunk should not be requested until an agent opens `/agent`. Record the emitted AgentPanel file and compare the request waterfall. Do not treat the old Phase 1 scaffold build as a comparable application baseline.

## Hub cache measurement

The process-local cache key is `hubs:all` and its TTL is 60 seconds. Measure request durations on the same backend instance and with the same network conditions:

| Request | Expected header | Measured response time |
| --- | --- | --- |
| First `GET /api/v1/hubs` after expiry or invalidation | `X-Cache: MISS` | 53.51 ms |
| Next `GET /api/v1/hubs` within 60 seconds | `X-Cache: HIT` | 1.91 ms |

These are single-run server elapsed times recorded by `requestLogger` during the API smoke run against the configured Atlas database. They are examples, not a benchmark. For a report, repeat under a stated network/connection condition using the browser Network panel or PowerShell's `Measure-Command` around two successive `Invoke-WebRequest` calls. Send a PATCH to `/hubs/:id` as an agent and request hubs again to confirm the next result is a MISS. Do not compare a cold database connection with a warm one without noting the difference.

## Scaling analysis

`node-cache` and the EventEmitter live inside one Node.js process. With three API instances behind a load balancer, each instance has its own hub cache, so one instance can serve stale data after another toggles a hub. A booking event emitted on one instance is only received by listeners in that same process; the other instances cannot share its work or recover it if that process stops.

Use Redis (or another shared cache) for hub data and publish invalidation after a hub update. Use a shared broker or durable queue such as RabbitMQ, Kafka, or Redis Streams for booking notifications. Any API instance can publish a booking event, and a worker group can consume it with retries and durable delivery. Keep the in-process versions for this single-process practical demonstration.

## PDF report screenshot checklist

Capture genuine evidence from the running application for `24CS027_SetA_Report.pdf`:

- MyParcels page with parcel cards, status badges, and the status filter.
- POST parcel success response (201).
- A validation or duplicate error response (400 or 409).
- Build output showing AgentPanel in a separate chunk.
- Network panel showing the lazy chunk loading only on the agent route.
- `X-Cache: MISS` and `X-Cache: HIT` response headers.
- Console log where the booking response returns before `[NOTIFY] done`.
- MongoDB Atlas/Compass showing a saved Parcel document.

Do not fabricate screenshots or performance measurements. Fill the measurement tables using the actual outputs captured for the report.
