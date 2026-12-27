# Perii Chillies on AWS Amplify Gen 3

## Deployment

Use the repository root, Next.js server rendering, Node.js 22.15 or later, npm ci and npm run build. Deploy the production branch with the Amplify backend enabled. No static export, persistent local disk, separate RDS instance, NAT gateway or permanent AWS access keys are needed.

1. Keep the environment IAM role in scoped mode. Amplify injects AMPLIFY_BACKEND_BRANCH_ARN, AMPLIFY_DATABASE_HOST, AMPLIFY_DATABASE_PORT and AMPLIFY_DATABASE_NAME. The AWS connector supplies temporary credentials to a pool of up to three connections per warm server. DATABASE_URL is for a separate PostgreSQL installation.
2. Amplify applies root migrations/*.sql once, in order and in a transaction. Never edit an applied migration. The cafe schema is private to the server. The public Data API has no grants. Existing application sessions, password hashes, roles and guest receipts use the app's own tables.
3. Attach the dedicated private Mumbai S3 bucket to production through the S3 integration with no variable prefix. Keep Block Public Access on, ACLs off and S3 managed encryption. Amplify supplies BUCKET_NAME and BUCKET_REGION. Give previews separate storage if needed. Keep the production bucket out of local and preview configurations.
4. Use NEXT_PUBLIC_SITE_URL for the confirmed HTTPS origin. Same-host requests work by default. Set ALLOWED_ORIGINS only for trusted additional origins. Keep secure cookies enabled in production. Never enable the local mailbox on AWS. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM as server variables before relying on mail or password reset. Run the queue from the authenticated admin console or use a protected outbox worker.
5. Redeploy after integration or environment changes. Verify /, /menu, /reservation, /api/availability and /login. Anonymous requests to /api/admin/overview must be rejected. Inspect runtime logs if a route fails. An old deployment URL stays tied to its old build.

Image processing imports Sharp through the cafe-image-engine npm alias. Keep its version aligned with Sharp. The build stages native libraries under @cafe-native because OpenNext omits sharp and @img packages from the Next.js runtime. Run npm run build so the image processor self-check executes. Check /api/media/missing for HTTP 404 and anonymous /api/admin/media for HTTP 401 after release.

## Fresh launch

Only default settings, service hours, booking policy and site copy are created. No local accounts, bookings, original photos or test records are imported. Inventory and public indexing stay off pending owner approval. Add approved content and real table capacity before enabling instant booking.

To provision an operator, run npm run admin:provision once from a trusted shell with the target PostgreSQL connection and fresh ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME and ADMIN_ROLE values explicitly in the process environment. For Amplify use the branch connection variables above and an authorized AWS session with database access. Do not put admin passwords in Git, browser variables, deployment logs or a persistent build command. This command resets an existing matching account's password and sessions. Verify the target first.

## Maintenance and cost

- Keep the Basic plan and paid overages disabled. S3 storage and operations are separate. Monitor usage, especially uploads and generated variants. Deleting a media record does not purge stored copies or shared variants. Review unused objects against the database and backups before removal.
- Back up the private schema with PostgreSQL tooling and the media prefix separately. Verify restores in isolation. A deployment rollback does not reverse an applied database migration. Use a forward correction for schema changes.
- Local SQLite migrations under db/migrations and existing local files remain available when cloud variables are unset. The SQLite migrate, bootstrap, backup, restore, media preparation and shift scripts are local-only. Never point them at production.
- Run npm test, npm run typecheck, npm run lint and npm run build. To run tests/postgres.test.ts set CAFE_TEST_POSTGRES to a disposable PostgreSQL URL on 127.0.0.1 with database creation rights. The suite creates and drops its own random database. Optionally set CAFE_TEST_S3 to a local S3 emulator on 127.0.0.1 with a local-cafe-test bucket and S3RVER test credentials. Never use real cloud credentials for these tests.

[AWS migrations](https://docs.aws.amazon.com/amplify/latest/userguide/backend-data.html) · [Database connector](https://docs.aws.amazon.com/amplify/latest/userguide/backend-database-connect.html) · [S3 integration](https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-s3.html)
