# Calorie Tracker (Node.js + Express + PostgreSQL)

## 1. Run it on your computer
1. Install Node.js (LTS) and PostgreSQL.
2. Create the database:  `createdb calorie_tracker`   (or use pgAdmin)
3. `cp .env.example .env` then edit DATABASE_URL and JWT_SECRET.
4. `npm install`
5. `npm run db:setup`   (creates the tables from schema.sql)
6. `npm run dev`  then open http://localhost:3000

## 2. Where to read the code (learning order)
1. schema.sql    - PostgreSQL: tables, primary keys, foreign keys, indexes
2. db.js         - connecting Node to PostgreSQL with a Pool
3. server.js     - Express: routes, middleware, JWT auth, bcrypt password hashing
4. public/index.html - the front end calling your API with fetch()

## 3. Put it on the internet (needed before the Play Store)
Host Node + PostgreSQL somewhere with HTTPS (Render, Railway, Fly.io...).
Set DATABASE_URL and JWT_SECRET as environment variables there, run schema.sql once.
Some hosts require `ssl: { rejectUnauthorized: false }` in db.js's Pool.

## 4. Play Store (Trusted Web Activity)
1. Replace public/icons/*.png with your real logo (192x192 and 512x512).
2. Check your live HTTPS URL at https://www.pwabuilder.com
3. Package it for Android there (or use Google's Bubblewrap CLI).
4. Create a Google Play Console developer account (one-off fee) and upload the .aab file.
5. Complete the store listing and policy forms. Check Google's current testing rules for new accounts.
