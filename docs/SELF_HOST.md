# SahiScan on a private server

Use Node 22 and keep both project directories together. Express serves the React build and /api on one origin. Production ignores VITE_API_BASE_URL. The backend also imports the shared field labels from Frontend/src/shared.

## Private local rehearsal

From the repository root, use the lockfiles on a clean machine with network access for installation.

~~~powershell
npm ci --prefix Frontend --include=dev
npm run build --prefix Frontend
npm ci --prefix Backend --omit=dev
cd Backend
node scripts/verifyDeployment.js
~~~

This loopback check imports Express without connecting to Atlas. It checks HTML navigation, a JS asset, API health, missing API routes and blocked environment file access. It does not authenticate or test a scan.

## Server configuration

Use a private runtime environment outside the repository. Set NODE_ENV to production. Set PORT to your internal port and CORS_ORIGINS to the exact public HTTPS origin. Set MONGODB_URI, JWT_SECRET (random, at least 32 characters), CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET. Keep secrets out of Vite and the Docker build. Use an isolated Atlas deployment for staging because the database name is fixed to lm_compliance. Verify the rules are populated before accepting traffic.

For the optional Gemini reader set GEMINI_API_KEY and GEMINI_MODEL. GEMINI_MAX_EDGE and GEMINI_TIMEOUT_MS are optional. Without the reader the app relies on OCR. Confirm image processing and retention permissions before testing real labels.

Run npm start from Backend with the production environment already configured. Keep eng.traineddata, hin.traineddata and assets/fonts in Backend. Keep the service behind a firewall. For a private container alternative run these commands from the repository root on a Docker host with an operator-provided environment file.

~~~sh
docker build -t sahiscan:staging .
docker run --rm --env-file /etc/sahiscan/runtime.env -p 127.0.0.1:5000:5000 sahiscan:staging
~~~

Use internal port 5000 for this example. Only expose a TLS reverse proxy after approval. Allow multipart requests up to 22 MiB and a proxy response timeout above the client's 180 seconds. Limit login attempts and simultaneous uploads at the proxy. Monitor memory, OCR time, Cloudinary time and Gemini timeouts. The health route only checks the running process.

Use GET /api/health for liveness and GET /api/health/ready for routing traffic.
Readiness returns 503 while MongoDB is disconnected. It does not check external readers or storage.
The application limits login to 30 attempts and signup to 10 per IP per ten minutes per process.
Set TRUST_PROXY_HOP to 1 only behind exactly one trusted proxy that overwrites X-Forwarded-For
and blocks direct access to Express. Otherwise leave it unset. Enforce shared limits at the
edge when running multiple replicas.

## Before release

Keep staging access restricted. Test login, a real label, a blank photo, History, mismatch persistence, reports and admin access with dedicated accounts. Compare extracted values with the actual packaging. Verify Gemini fallback and measure slow-network performance. Test concurrent requests before sizing the host. Keep the previous image and an Atlas backup for rollback. No production release or data migration is part of this preparation.
