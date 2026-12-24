# Putting the API online: instructions for the infrastructure agent

You are the agent that manages the Helonyxe server, its Kubernetes cluster and the repository `helonyxe/helonyxe-gitops`. The site `https://sidoine-jacques.helonyxe.com` is already online. Your job is to add its API, its database and its private page, without interrupting the site.

Work through the steps in order. Each step ends with a check: do not go on until it passes. If one fails and the table at the end does not explain it, stop and report the exact error to Jodev.

**The wedding is on 15 and 16 January 2027 and guests must answer by 3 January 2027.** Finish before the link is sent to them.

## Rules

1. Never write a password, a key or a full `DATABASE_URL` in Git, in a chat, in a ticket or in a pipeline log. Values in capitals such as `DB_PASSWORD` are created on the server and stay there.
2. Everything in Kubernetes goes through `helonyxe-gitops`. Do not create lasting objects with `kubectl apply`. The one exception is a Secret, if that is how this cluster already does it.
3. Follow what already exists. The site's own files in `apps/helonyxe/sidoine-jacques/` are the model for labels, namespace, registry access, Ingress and secrets. If they differ from this document, they win.
4. Do not touch the other databases, roles or applications on the server.
5. Do not open PostgreSQL to the internet.

## What you are building

```
                      https://sidoine-jacques.helonyxe.com        (same name, same certificate)
                                        |
                                     Ingress
                         ______________/ \______________
                        |                               |
                 path /api/...                     every other path
                        |                               |
             Service sidoine-jacques-api        the site's Service (exists, unchanged)
                        |                               |
              API, NestJS, port 8080             nginx, port 8080
                        |                        /         the invitation
              PostgreSQL (exists)                /maries/  the couple's private page
              database "wedding"
```

| Item | Value |
| --- | --- |
| Source code | `api/` in this repository |
| Image | `registry.gitlab.com/wedding3922252/sidoine-jacques/api`, built and scanned by the job `api_build_image` |
| Ready-made Kubernetes files | `deploy/kubernetes/` in this repository |
| Port | 8080, HTTP |
| User | 1000, not root, read-only filesystem, `/tmp` writable |
| Program running | `GET /api/health/live` |
| Ready for guests | `GET /api/health/ready`, which also checks the database and its tables |
| Memory | about 100 MB |
| Outgoing connections | PostgreSQL only |

### Settings

| Name | Secret | Value |
| --- | --- | --- |
| `DATABASE_URL` | yes | `postgresql://wedding_app:DB_PASSWORD@DB_HOST:5432/wedding` |
| `COUPLE_PASSWORD` | yes | The password the couple type at `/maries/`. At least 12 characters. |
| `SESSION_SECRET` | yes | At least 32 random characters. Signs the session cookie. |
| `PUBLIC_ORIGIN` | no | `https://sidoine-jacques.helonyxe.com`, exactly, with no final slash |
| `TRUST_PROXY` | no | Number of proxies in front of the API. Step 6. |
| `PORT` | no | 8080 already in the image |

If a setting is missing or too short, the API stops at start and its log names the setting.

### Tables

You create an empty database. The API creates the tables itself: the init container `migrate` runs `node dist/migrate.js` before each start. It applies the files of `api/migrations/` once each, and two copies cannot run at the same time. **Never create or edit a table by hand.**

| Table | Holds |
| --- | --- |
| `guests` | Name, phone, coming or not, number of people, private message |
| `guest_ceremonies` | Which of the four ceremonies each guest attends |
| `rsvp_history` | Answers that were replaced |
| `messages` | The guestbook, visible or hidden |
| `message_reactions` | Reactions to guestbook messages |
| `schema_migrations` | Which migration files were applied |

---

## Step 0. Look before changing anything

```bash
kubectl get ingress,ingressroute,httproute -A 2>/dev/null | grep -i sidoine   # NAMESPACE and kind of routing
kubectl get svc -A | grep -iE 'postgres|pgbouncer'                           # is PostgreSQL in the cluster?
kubectl get application -A | grep -i sidoine                                  # the Argo CD application
git -C helonyxe-gitops ls-files apps/helonyxe/sidoine-jacques                 # the site's files
```

Write down:

- `NAMESPACE`: where the site runs. The API goes in the same one.
- `DB_HOST`: the address that pods use to reach PostgreSQL. Copy it from another application that already uses this PostgreSQL. If it runs in the cluster it looks like `postgres.databases.svc.cluster.local`. If it runs on the server itself, use the server's private address, never `localhost`: inside a pod, `localhost` is the pod.
- How the other applications store secrets in GitOps (Sealed Secrets, External Secrets, SOPS or by hand). Use the same way.
- Whether a backup already covers every PostgreSQL database.

**Check:** you know all four, and `curl -sI https://sidoine-jacques.helonyxe.com/ | head -1` answers `200`.

## Step 1. Create the database

PostgreSQL 13 or newer is needed. Open a shell on the machine that can administer it. The passwords are created in this shell and never displayed.

```bash
set +o history                              # keep these lines out of the shell history
umask 077
DB_PASSWORD=$(openssl rand -hex 24)         # letters and digits only, so it is safe inside a URL
SESSION_SECRET=$(openssl rand -hex 32)
COUPLE_PASSWORD="$(openssl rand -hex 2)-$(openssl rand -hex 2)-$(openssl rand -hex 2)-$(openssl rand -hex 2)"
```

Then run this as the PostgreSQL administrator. `ADMIN_PSQL` stands for the way you open psql here, for example `sudo -u postgres psql`, or `kubectl exec -i -n databases postgres-0 -- psql -U postgres`.

```bash
ADMIN_PSQL -v ON_ERROR_STOP=1 <<SQL
SET log_statement = 'none';
SET log_min_duration_statement = -1;
CREATE ROLE wedding_app LOGIN PASSWORD '${DB_PASSWORD}' NOSUPERUSER NOCREATEDB NOCREATEROLE CONNECTION LIMIT 20;
CREATE DATABASE wedding OWNER wedding_app ENCODING 'UTF8' TEMPLATE template0;
REVOKE ALL ON DATABASE wedding FROM PUBLIC;
SQL
```

If it says that the role or the database already exists, stop and ask: somebody may have started this work.

If PostgreSQL runs on the server and not in the cluster, also check that:

- `listen_addresses` includes the private address used as `DB_HOST`;
- `pg_hba.conf` lets the pods in, with a line limited to this database and this role, such as `host wedding wedding_app POD_NETWORK scram-sha-256`, followed by a reload;
- the firewall allows port 5432 from the pod network only.

**Check,** from inside the cluster:

```bash
kubectl run pg-check -n NAMESPACE --rm -i --restart=Never --image=postgres:16-alpine \
  --env="PGPASSWORD=$DB_PASSWORD" -- psql -h DB_HOST -U wedding_app -d wedding -Atc 'select current_user, current_database()'
```

It prints `wedding_app|wedding`. The pod is removed at once.

## Step 2. Store the secret

The Secret is named `sidoine-jacques-api`, in `NAMESPACE`, with exactly three keys. In the same shell as step 1:

```bash
kubectl create secret generic sidoine-jacques-api -n NAMESPACE --dry-run=client -o yaml \
  --from-literal=DATABASE_URL="postgresql://wedding_app:${DB_PASSWORD}@DB_HOST:5432/wedding" \
  --from-literal=COUPLE_PASSWORD="$COUPLE_PASSWORD" \
  --from-literal=SESSION_SECRET="$SESSION_SECRET" > /dev/shm/sidoine-api-secret.yaml
```

- **Sealed Secrets, SOPS or similar:** encrypt this file, commit only the encrypted result.
- **Secrets made by hand in this cluster:** `kubectl apply -f /dev/shm/sidoine-api-secret.yaml`, and make sure Argo CD does not prune it.

If PostgreSQL requires an encrypted connection, add `?sslmode=require` at the end of `DATABASE_URL`.

Then remove the traces:

```bash
shred -u /dev/shm/sidoine-api-secret.yaml; unset DB_PASSWORD SESSION_SECRET COUPLE_PASSWORD; set -o history
```

**Check:** `kubectl get secret sidoine-jacques-api -n NAMESPACE -o json | jq '.data | keys'` lists `COUPLE_PASSWORD`, `DATABASE_URL` and `SESSION_SECRET`. The kubectl command shows names only.

## Step 3. Find the image

Every push to `main` builds the image. In GitLab, project `wedding3922252/sidoine-jacques`, open the latest pipeline of `main`. The jobs `api_tests`, `api_build_image` and `api_trivy_image` must be green. The log of `api_build_image` ends with:

```
published registry.gitlab.com/wedding3922252/sidoine-jacques/api@sha256:...
```

Note the digest, from `sha256:` on.

**Check:** the three jobs are green and you have the digest. If `api_trivy_image` is red, a serious flaw was published in a package: report it, do not skip the scan.

## Step 4. Add the API to GitOps

Copy `deployment.yaml` and `service.yaml` from `deploy/kubernetes/` into `helonyxe-gitops`, next to the site's own Deployment (usually `apps/helonyxe/sidoine-jacques/base/`). Name them `api-deployment.yaml` and `api-service.yaml`. Then:

1. Add both to the `resources` of that folder's `kustomization.yaml`.
2. In `api-deployment.yaml`, copy the site's `imagePullSecrets` if it has one. The image is in the same registry project, so the same access works.
3. Copy any label, annotation or limit that the other applications must carry, and run `python3 scripts/validate-manifests.py` if that script exists.
4. If the overlay uses `labels` with `includeSelectors: true` or `commonLabels`, check that the selector of the API's Service matches only the API's pod, and that the site's Service does not match it.
5. If the namespace has NetworkPolicies, allow: Ingress controller to the API on 8080, API to PostgreSQL on 5432, API to DNS.
6. In `apps/helonyxe/sidoine-jacques/overlays/production`, set the image. The name must be `sidoine-jacques-api`, because the pipeline updates that name later:

```bash
kustomize edit set image sidoine-jacques-api=registry.gitlab.com/wedding3922252/sidoine-jacques/api@sha256:THE_DIGEST
kustomize build . | grep -A1 -E 'image:'
```

Commit, push, let Argo CD sync.

**Check:**

```bash
kubectl rollout status deploy/sidoine-jacques-api -n NAMESPACE --timeout=180s
kubectl logs deploy/sidoine-jacques-api -n NAMESPACE -c migrate     # applied 001_init.sql, database is up to date
kubectl port-forward -n NAMESPACE svc/sidoine-jacques-api 9080:80 & sleep 2
curl -s localhost:9080/api/health/ready; kill %1                     # {"status":"ok"}
```

The site has not changed for anybody at this point.

## Step 5. Send /api to the API, on the same domain name

**Nothing to do in DNS and nothing to do for the certificate:** the name `sidoine-jacques.helonyxe.com` already points to this Ingress and already has HTTPS. You only add one path to the route that exists.

The path must reach the API whole: `/api/health/live` stays `/api/health/live`. Do not strip `/api` and do not rewrite.

**Standard Ingress** (nginx, Traefik and others). In the site's Ingress, under the same host, add `/api` before `/`:

```yaml
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: sidoine-jacques-api
                port:
                  name: http
```

If that Ingress has a rewrite annotation (`nginx.ingress.kubernetes.io/rewrite-target`) or a strip-prefix middleware, it would apply to `/api` too. In that case make a second Ingress for `/api`, same host, same `ingressClassName` and same `tls` block, without that annotation.

**Traefik IngressRoute:**

```yaml
    - kind: Rule
      match: Host(`sidoine-jacques.helonyxe.com`) && PathPrefix(`/api`)
      services:
        - name: sidoine-jacques-api
          port: http
```

**Gateway API HTTPRoute:** in the site's `HTTPRoute`, add a rule before the existing one:

```yaml
    - matches: [{ path: { type: PathPrefix, value: /api } }]
      backendRefs: [{ name: sidoine-jacques-api, port: 80 }]
```

If a CDN such as Cloudflare is in front, `/api/*` must never be cached. The API already answers `Cache-Control: no-store`.

**Check:**

```bash
B=https://sidoine-jacques.helonyxe.com
curl -s $B/api/health/ready                                             # {"status":"ok"}
curl -s $B/api/messages                                                 # []
curl -s -o /dev/null -w '%{http_code}\n' $B/api/couple/overview         # 401: the private data is closed
curl -s -o /dev/null -w '%{http_code}\n' $B/                            # 200: the invitation still works
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'Origin: https://example.com' $B/api/couple/logout   # 403
```

## Step 6. Check that the API sees the real address of visitors

The API slows down anyone who tries many passwords or sends floods of messages, address by address. If it sees the proxy's address in place of the visitor's, all guests count as one and could be blocked together.

```bash
curl -s https://api.ipify.org; echo                                     # your public address
curl -s -o /dev/null -X POST -H 'Content-Type: application/json' -d '{"password":"address check"}' $B/api/couple/login
kubectl logs deploy/sidoine-jacques-api -n NAMESPACE -c api --tail=5    # "wrong password from ..."
```

- **The log shows your public address:** correct.
- **It shows a private address or a CDN address:** the Ingress does not pass the visitor's address on. With a CDN, trust its forwarded headers in the Ingress controller for the CDN's address ranges only, then set `TRUST_PROXY` to `2`. On a single server without a CDN, the Ingress controller's Service usually needs `externalTrafficPolicy: Local`. Ask Jodev before changing a setting shared by other applications.
- Never set `TRUST_PROXY` higher than the real number of proxies: visitors could then invent an address.

Run the check from an IPv4 connection, or compare with your IPv6 address if the log shows one.

**Check:** the address in the log is yours.

## Step 7. Switch the site from preview to real

Until now the site keeps answers on each guest's phone. In GitLab, project `wedding3922252/sidoine-jacques`, **Settings, CI/CD, Variables**, add:

| Key | Value | Options |
| --- | --- | --- |
| `VITE_API_URL` | `/api` | not masked, "Expand variable reference" off |
| `API_DEPLOY` | `true` | not masked |

Tick "Protect variable" only if `main` is a protected branch.

- `VITE_API_URL` makes the site use the API. It is read when the image is built, so the site must be built again.
- `API_DEPLOY` lets the job `api_deploy:gitops` update the API's image by itself at each push. Do not set it before step 4 is done.

Then **Build, Pipelines, New pipeline** on `main`, and wait until `deploy:gitops` and `api_deploy:gitops` are green and Argo CD is synced.

**Check:** `https://sidoine-jacques.helonyxe.com/maries/` shows a password field. If it says "Cette page s'ouvrira bientôt", the site was built without `VITE_API_URL`.

## Step 8. Test everything on the live site

On a computer with Node 22, in a clone of this repository. The test makes one guest and one message with recognisable names, checks them on both sides, and deletes them.

```bash
npm ci && npx playwright install chromium
read -rs FULL_TEST_PASSWORD && export FULL_TEST_PASSWORD                # paste the couple's password, it stays hidden
BASE_URL=https://sidoine-jacques.helonyxe.com npx playwright test tests/full.spec.js --project=phone
unset FULL_TEST_PASSWORD
```

**Check:** `6 passed`. If the test stops halfway, open `/maries/` and delete the guest "Marie Essai" and the message that contains "Que Dieu vous bénisse" followed by digits.

## Step 9. Backups

If the server already saves every PostgreSQL database, check that `wedding` is included and skip the rest of this step.

Otherwise add `deploy/kubernetes/backup.yaml` to GitOps as `api-backup.yaml`. It saves the database every night at 02:30, Cameroon time, and keeps 30 days. Set the image to the major version of the PostgreSQL server, or a newer one: `pg_dump` refuses a server newer than itself.

```bash
kubectl create job -n NAMESPACE --from=cronjob/sidoine-jacques-backup backup-test
kubectl wait -n NAMESPACE --for=condition=complete job/backup-test --timeout=120s
kubectl logs -n NAMESPACE job/backup-test                               # one .dump file
kubectl delete job -n NAMESPACE backup-test
```

These copies are on the same server as the database. Copy them to another place as well if the server has a way to do so.

To restore a copy: `pg_restore --clean --if-exists --no-owner --dbname "$DATABASE_URL" FILE.dump`, with the API scaled to 0 through GitOps during the operation. Restoring replaces the present data: ask Jodev first.

**Check:** one backup exists and its job is green.

## Step 10. Give the password to Jodev

Jodev reads it himself, on the server. Do not send it.

```bash
kubectl get secret sidoine-jacques-api -n NAMESPACE -o jsonpath='{.data.COUPLE_PASSWORD}' | base64 -d; echo
```

He gives it to the couple with the address `https://sidoine-jacques.helonyxe.com/maries/`.

Then report to Jodev: which steps passed, where PostgreSQL runs, how the secret is stored, where backups go, and anything you did differently from this document.

---

## Later

**Change the couple's password.** Change `COUPLE_PASSWORD` in the Secret, then restart the API (`kubectl rollout restart deploy/sidoine-jacques-api -n NAMESPACE`). Everybody is signed out.

**Publish a new version.** Push to `main`. Nothing else.

**Go back.** Revert the commit in `helonyxe-gitops`. To cut the API off completely: remove the variable `VITE_API_URL`, run the pipeline, then remove the API's files. The database stays.

**After the wedding.** The database holds the names and phone numbers of the guests. Agree on a date with the couple. On that date, let them download the Excel file, then delete the database, its role and its backups, with Jodev's written approval.

## When something fails

| What you see | Cause and remedy |
| --- | --- |
| Pod in `CreateContainerConfigError` | The Secret is missing, in another namespace, or a key has another name. Step 2. |
| Pod in `ImagePullBackOff` | `imagePullSecrets` was not copied, or the digest is wrong. Steps 3 and 4. |
| `migrate` fails with `ECONNREFUSED` or a timeout | Wrong `DB_HOST`, firewall, NetworkPolicy or `listen_addresses`. Step 1. |
| `migrate` fails with `no pg_hba.conf entry` | Add the line of step 1. If the message ends with `no encryption`, add `?sslmode=require` to `DATABASE_URL`. |
| `migrate` fails with a certificate error | `DATABASE_URL` asks for `sslmode=verify-full` and the certificate is not signed by a known authority. Use `?sslmode=require` inside a private network. |
| `migrate` fails with `password authentication failed` | The password in the Secret is not the role's. Set it again with `ALTER ROLE wedding_app PASSWORD '...'` and update the Secret. |
| `migrate` fails with `permission denied for schema public` | The database does not belong to `wedding_app`: `ALTER DATABASE wedding OWNER TO wedding_app`. |
| `migrate` says a file `was changed after it was applied` | Somebody edited an old migration. Report it: the fix is in the code. |
| `the API did not start: ... is missing` | The named setting is absent or too short. |
| Ready stays at 503 | The database does not answer, or `migrate` did not run. Read both logs. |
| `/api/...` shows a 404 page from nginx | The Ingress sends `/api` to the site. Step 5. |
| `/api/...` shows `Cannot GET /health/live` | The Ingress strips `/api`. Step 5. |
| Every form fails with 403 | `PUBLIC_ORIGIN` is not exactly the address in the browser. |
| Sign-in works, then asks again | The page was opened in `http`. The cookie exists only in `https`. |
| Many guests see "Trop d'envois d'affilée" | The API sees one address for everybody. Step 6. |
| The `api_deploy:gitops` job fails with `failed application contract` | `scripts/validate-manifests.py` refuses the files of step 4. Its message says why. |
