# Restaurant Reservation Management System

A full-stack MERN application for managing restaurant table reservations, with
separate customer and administrator experiences.

**Stack:** React (Vite) · Node.js/Express · MongoDB (Mongoose) · JWT auth

---

## 1. Project Structure

```
restaurant-reservation-system/
├── backend/           Express API (Node.js + MongoDB)
│   ├── src/
│   │   ├── config/        DB connection
│   │   ├── models/        User, Table, Reservation (Mongoose schemas)
│   │   ├── middleware/     JWT auth, role guard, centralized error handler
│   │   ├── controllers/    Business logic (auth, tables, reservations)
│   │   ├── routes/        Express route definitions
│   │   ├── utils/         Shared constants (time slots, roles, status)
│   │   └── seed.js        Seeds demo tables + a default admin account
│   ├── server.js
│   └── .env.example
└── frontend/          React SPA (Vite)
    ├── src/
    │   ├── api/            Axios client with JWT interceptor
    │   ├── context/        AuthContext (login/register/logout/session)
    │   ├── components/     Navbar, ProtectedRoute
    │   └── pages/          Login, Register, CustomerDashboard, AdminDashboard
    └── .env.example
```

---

## 2. Setup Instructions

### Prerequisites
- Node.js 18+
- A MongoDB instance (local `mongod`, Docker, or a free MongoDB Atlas cluster)

### Backend

```bash
cd backend
cp .env.example .env       # then edit MONGO_URI / JWT_SECRET as needed
npm install
npm run seed                # creates 8 demo tables + a default admin account
npm run dev                  # starts the API on http://localhost:5000
```

Default seeded admin login: **admin@restaurant.com / Admin@123**

### Frontend

```bash
cd frontend
cp .env.example .env       # points to the backend API (defaults to localhost:5000)
npm install
npm run dev                  # starts the app on http://localhost:5173
```

Open `http://localhost:5173`, register a customer account (or log in as the
seeded admin) and start booking tables.

### Production build (frontend)
```bash
npm run build   # outputs static files to frontend/dist
```

---

## 3. Assumptions Made

- A **single restaurant** with a **fixed set of tables**, seeded via `npm run seed`
  (8 tables with capacities from 2–8). Admins can add/edit/deactivate/delete
  tables afterward through the Admin Panel.
- Reservations are made against **fixed one-hour time slots** (11:00–23:00)
  rather than arbitrary start/end times. This keeps overlap detection simple
  and unambiguous (see §4) and matches the "time slot" language in the brief.
- Public registration (`/api/auth/register`) always creates a **customer**
  account. Admin accounts are provisioned only via the seed script (or
  directly in the database), so nobody can grant themselves admin access
  through the public signup form. This can be relaxed for demo purposes via
  the `ALLOW_ADMIN_SIGNUP=true` env flag.
- A customer **selects a specific table** from the list of tables that are
  both large enough and unbooked for the chosen date/slot, rather than the
  system silently auto-assigning one. This keeps the "assigned table" concept
  explicit and visible to the user.
- Cancelling a reservation is a **soft delete** (`status: cancelled`) rather
  than removing the document, preserving history for the admin view.
- Dates are stored/compared as plain `YYYY-MM-DD` strings rather than JS
  `Date` objects, avoiding timezone-conversion bugs when comparing "is this
  slot already booked."

---

## 4. Reservation & Availability Logic

Validation happens in two layers:

**1. Application-level checks (`reservationController.js`)**
   - Reject past dates and invalid/unknown time slots.
   - Reject a guest count greater than the selected table's capacity.
   - Look up whether an **active** reservation already exists for the same
     `(table, date, timeSlot)` combination and reject with `409 Conflict` if so.

**2. Database-level constraint (`Reservation` model)**
   - A **partial unique index** on `{ table, date, timeSlot }`, scoped to
     `status: "active"`, acts as the final source of truth. If two requests
     race each other and both pass the application-level check (e.g. near-
     simultaneous bookings), MongoDB rejects the second insert with a
     duplicate-key error, which the controller catches and turns into a
     friendly `409` response. Cancelled reservations are excluded from the
     index (via the partial filter), so a freed-up slot can be rebooked.

**Availability endpoint** (`GET /api/tables/available`) returns only tables
that are: active, have capacity ≥ requested guests, and have no active
reservation for the given date/slot — this is what powers the "Table" dropdown
on the booking form, so a customer can only select a table that is actually
bookable.

---

## 5. Role-Based Access Control

- Authentication uses **JWT** (7-day expiry by default). The token is issued
  on login/register and sent as `Authorization: Bearer <token>` on every
  subsequent request.
- `middleware/auth.js` exposes:
  - `protect` — verifies the JWT and attaches the user to `req.user`; all
    `/api/tables` and `/api/reservations` routes require this.
  - `authorize(...roles)` — restricts a route to specific roles (used to gate
    admin-only endpoints such as creating tables or viewing all reservations).
- **Customer** capabilities: create a reservation, view *only their own*
  reservations (`GET /api/reservations/my`), cancel *only their own*
  reservation (ownership is checked server-side, not just hidden in the UI).
- **Administrator** capabilities: view all reservations with optional
  `?date=` / `?status=` filters, update or cancel *any* reservation, and
  manage the table inventory (create/update/deactivate/delete).
- On the frontend, `ProtectedRoute` redirects unauthenticated users to
  `/login` and redirects users to their appropriate dashboard if they try to
  access a route for the other role — but this is a UX convenience only; the
  backend is the actual authorization boundary.

---

## 6. API Overview

| Method | Endpoint                        | Access          | Description                          |
|--------|----------------------------------|-----------------|---------------------------------------|
| POST   | `/api/auth/register`             | Public          | Register (always as customer)         |
| POST   | `/api/auth/login`                 | Public          | Login, returns JWT                    |
| GET    | `/api/auth/me`                    | Authenticated   | Current user profile                  |
| GET    | `/api/meta`                       | Public          | List of valid time slots              |
| GET    | `/api/tables`                     | Authenticated   | List all tables                       |
| GET    | `/api/tables/available`           | Authenticated   | Tables free for a date/slot/guests    |
| POST   | `/api/tables`                     | Admin           | Create a table                        |
| PATCH  | `/api/tables/:id`                 | Admin           | Update / activate / deactivate table  |
| DELETE | `/api/tables/:id`                 | Admin           | Delete a table (if no active bookings)|
| POST   | `/api/reservations`               | Customer        | Create a reservation                  |
| GET    | `/api/reservations/my`            | Customer        | View own reservations                 |
| DELETE | `/api/reservations/:id`           | Customer        | Cancel own reservation                |
| GET    | `/api/reservations`               | Admin           | View all reservations (filterable)    |
| PATCH  | `/api/reservations/:id`           | Admin           | Update any reservation                |
| DELETE | `/api/reservations/:id/admin`     | Admin           | Cancel any reservation                |

All error responses share the shape `{ "message": "..." }` with an
appropriate HTTP status code (400/401/403/404/409/500), produced by the
centralized error handler in `middleware/errorHandler.js`.

---

## 7. Deployment Notes

- **Backend**: deploy to Render/Railway (or similar). Set `MONGO_URI` to a
  MongoDB Atlas connection string, set `JWT_SECRET` to a strong random value,
  and set `CLIENT_ORIGIN` to your deployed frontend URL for CORS.
- **Frontend**: deploy to Vercel/Netlify. Set `VITE_API_BASE_URL` to your
  deployed backend's `/api` URL as a build-time environment variable.
- Remember to run `npm run seed` once against the production database (or
  seed manually) so there are tables to book and an admin account to log in
  with.

---

## 8. Known Limitations

- Time slots are fixed one-hour blocks; there's no support for custom
  reservation durations or split/merged tables for large parties.
- No email/SMS confirmation or reminder notifications (explicitly out of
  scope per the assignment brief).
- No pagination on the admin "all reservations" list; fine for a single
  restaurant at this stage but would need it at scale.
- No rate limiting on auth endpoints.
- The unique index prevents a double-booked table, but doesn't prevent a
  single customer from booking multiple different tables in the same slot on
  a whim — there's no "one active reservation per customer per slot" rule,
  since the brief doesn't call for it.

## 9. Areas for Improvement (with more time)

- Add automated tests (Jest/Supertest for the API, React Testing Library for
  the frontend) — none are included given the 48-hour scope.
- Add pagination/search on the admin reservations table.
- Allow admins to configure time slots and restaurant hours instead of a
  hardcoded list.
- Add optimistic UI updates and toast notifications instead of `window.alert`
  confirms.
- Add refresh tokens / shorter-lived access tokens for better security.
- Dockerize both services with a `docker-compose.yml` for one-command local
  setup (including a MongoDB container).
