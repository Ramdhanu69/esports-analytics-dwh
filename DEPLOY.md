# Deploying to Vercel

One Vercel project runs both parts (see `vercel.json`): the Next.js site and the FastAPI backend under `/api`.
The only thing it needs is a PostgreSQL database. The dataset takes about 110 MB.

1. Push this repository to GitHub.
2. Create a PostgreSQL database, for example Neon from the Vercel Storage tab.
3. Set `DATABASE_URL` (the pooled connection string) in the Vercel project for Production and Preview.
4. Load the schema and data once from your own computer. Put the direct (unpooled) connection string in `.env`
   as `DATABASE_URL=...`, then:

       pip install "psycopg[binary,pool]" pydantic-settings argon2-cffi
       python scripts/setup_cloud_db.py

   It asks you to choose the password for the `admin` user. Running it again is safe.
5. Redeploy, then open `/health/ready`. It should say `"database": "connected"`.

Place the database in the same region as the Vercel functions (default `iad1`, US East), or pages will be slow.

Do not run `bootstrap_admin.py --sample-users` or set `NEXT_PUBLIC_SHOW_DEMO_LOGINS=true` against the live
database: those passwords are in the source code.

## Running locally

    uvicorn backend.main:app --port 8000        # from this folder, uses DATABASE_URL from .env
    cd frontend && npm install && npm run dev   # http://localhost:3000

The Streamlit dashboard in `app/` is a separate academic demo and does not run on Vercel.
