# Aurora - Real-time User Reward & Gamified Points System

Aurora is a full-stack, visually stunning gamified reward dashboard built using **React (Vite)**, **Node.js (Express)**, and **SQLite**. It offers user profiles, real-time points updates, QA and upvote bonuses, downvote penalties with smart clamping, points transfers, and an immutable transaction log.

---

## Key Features

1. **User Auth & Profiles**: Secure registration and login using JWT session tokens and `bcrypt` password hashing. Profiles display real-time points balance, authored answers, and action audits.
2. **Dynamic Reward Calculations**:
   - **Answer Post**: Earn $+5$ points immediately.
   - **Upvote Bonus**: Earn a one-time $+5$ point bonus if your answer gets $5$ or more upvotes.
   - **Downvote Penalty**: Deduct $1$ point per downvote, mathematically clamped so the net contribution of any single answer never goes below $0$.
   - **Answer Removal**: Deduct the exact points contributed by that answer, returning the balance to normal.
   - **Absolute Clamping**: A user's total points balance can never go below $0$.
3. **P2P Point Transfers**:
   - Integrated search directory to find other users.
   - Transfer locked if the sender has $\le 10$ points.
   - Points are deducted from the sender and added to the recipient inside a secure database transaction.
4. **Rich Glassmorphism UI**: High-end styling built using standard Vanilla CSS custom variables, linear gradients, glowing indicators, responsive design, and smooth hover micro-animations.

---

## Tech Stack

- **Frontend**: React (Vite), Google Fonts (Outfit, Inter), Custom CSS.
- **Backend**: Node.js, Express, ES Modules.
- **Database**: SQLite (`sqlite3` with Promise-based relational transaction wrappers).
- **Authentication**: JWT (JSON Web Tokens).

---

## Setup & Running the Application

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed (v16+ recommended).

### 1. Set the Workspace Directory (Optional but Recommended)
Open the workspace directory in your terminal or IDE:
```bash
C:\Users\sahis\.gemini\antigravity\scratch\user-reward-system
```

### 2. Start the Backend API Server
Navigate to the `backend` folder and run the server:
```bash
cd backend
npm install
npm run start
```
The server will initialize the SQLite database schema and run on: **`http://localhost:5000`**

### 3. Start the Frontend React Web App
In a new terminal window, navigate to the `frontend` folder and run Vite's dev server:
```bash
cd frontend
npm install
npm run dev
```
The client app will compile and start on: **`http://localhost:3000`**

Open **`http://localhost:3000`** in your browser to explore the system!

---

## Verification & Sandbox Testing Playbook

To verify all features work together perfectly:
1. **Register two users** in the browser: `UserA` and `UserB`.
2. **Log in as `UserA`**:
   - Note that `UserA` starts with `0 XP` points.
   - Create a new answer (e.g. Question: *How does JWT verify signatures?*, Answer: *By validating the HMAC SHA256 signature.*).
   - Verify points instantly become **`5 XP`** and a transaction log of `+5` appears in the list.
3. **Verify the upvote bonus threshold**:
   - Click "Upvote" 4 times (upvotes become 4) -> Points remain `5 XP`.
   - Click "Upvote" a 5th time (upvotes become 5) -> Points instantly jump to **`10 XP`** (the one-time upvote bonus of `+5` is applied).
   - Click "Upvote" again (upvotes become 6) -> Points remain `10 XP` (proves the bonus is one-time).
4. **Verify transfer validations & locking**:
   - Try to search for `UserB` and transfer points -> Notice the transfer is disabled because `UserA` has exactly `10 XP` points (needs $>10$).
   - Create a second answer -> Points become **`15 XP`**.
   - Search for `UserB` and transfer **`12 XP`** points.
   - Verify:
     - `UserA`'s balance instantly drops to **`3 XP`**.
     - A transaction log of `-12` appears for `UserA`.
5. **Verify downvote clamping**:
   - Click "Downvote" on `UserA`'s first answer (which contributed 10 points) 11 times.
   - Verify that the answer's net contribution clamps at `0 XP` (instead of going negative).
   - Verify `UserA`'s total balance is clamped at `0 XP` (never goes negative).
6. **Verify login as `UserB`**:
   - Log in as `UserB` and notice they already have **`12 XP`** points in their balance, with a transaction log of `+12 XP` from `UserA`!
7. **Verify answer removal**:
   - Log back in as `UserA`, delete the second answer -> Verify points adjust correctly.
