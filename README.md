# FastyShare

Peer-to-peer file sharing in the browser. Files go directly from one user to another over a WebRTC data channel, so they never pass through or get stored on the server.

## How it works

1. Users sign up and log in (JWT authentication, bcrypt-hashed passwords).
2. You search for another user and pick a file to send.
3. The Node.js server only handles **signalling** over Socket.IO: it passes the WebRTC offer, answer and ICE candidates between the two browsers.
4. Once connected, the file is split into **64 KB chunks** and streamed over the data channel, then reassembled on the other side.

## Tech stack

| Part | Technology |
| --- | --- |
| Front end | React (Vite), Context API, Axios |
| Back end | Node.js, Express, Socket.IO |
| Database | SQLite (better-sqlite3) |
| Auth | JSON Web Tokens, bcrypt |
| Transfer | WebRTC data channels |

## Run it locally

```bash
npm run install:all
cp backend/.env.example backend/.env   # then set JWT_SECRET to a long random string
npm run dev
```

This starts the API on http://localhost:5000 and the front end on http://localhost:5173. The backend will not start without `JWT_SECRET`. The SQLite database is created automatically on first run.

To point the front end at a different API, set `VITE_API_URL` (for example `https://api.example.com/api`).

## Project structure

```
backend/    Express API, auth routes, Socket.IO signalling, SQLite models
frontend/   React app: login, signup and dashboard, WebRTC transfer logic
```
