# Deployment

How wuolalt gets onto the laptop, and how to rebuild it from this repo and the age key. Why it runs this way is in `docs/architecture.md` and ADR-0010.

## Where things are

- `deploy/clusters/server/`: what Flux reads first. `flux-system/` is written by `flux bootstrap`; don't edit it.
- `deploy/wuolalt/`: the app: PostgreSQL, web, worker, cloudflared and the network policies. Settings are in `config.env`, secrets in `secrets.sops.yaml`.
- `deploy/image-automation/`: commits the newest image's tag to `deploy/wuolalt/kustomization.yaml`.
- `.sops.yaml`: the public age key that secrets are encrypted to.

## Setting up the laptop

Do these in order. Rebuilding a dead laptop is the same, except that you restore the age key from the password manager instead of making one, and skip steps 4 and 5.

1. Stop the laptop sleeping when its lid closes (`HandleLidSwitch=ignore` in `/etc/systemd/logind.conf`) and install `flux`, `sops` and `age`.
2. Install k3s, and give your user its kubeconfig:

   ```sh
   curl -sfL https://get.k3s.io | sh -s - --disable traefik
   mkdir -p ~/.kube && sudo k3s kubectl config view --raw > ~/.kube/config && chmod 600 ~/.kube/config
   export KUBECONFIG=~/.kube/config   # also in your shell's startup file
   ```

3. Bootstrap Flux. The image controllers and the read-write key are what let it commit new image tags. Running it again on a working cluster is safe.

   ```sh
   flux bootstrap github --owner=Sgatanasio --repository=wuolalt --branch=main \
     --path=deploy/clusters/server --personal \
     --components-extra=image-reflector-controller,image-automation-controller \
     --read-write-key
   ```

   Give it the age key (made once with `age-keygen -o ~/age.key`, and kept in the password manager):

   ```sh
   kubectl -n flux-system create secret generic sops-age --from-file=age.agekey=$HOME/age.key
   ```

4. Replace every `PLACEHOLDER` in `.sops.yaml` (the public key: `age-keygen -y ~/age.key`) and `deploy/wuolalt/config.env`.
5. Make the secrets, from the root of the repo. `secrets.yaml` is gitignored; only the encrypted file is committed.

   ```sh
   cp deploy/wuolalt/secrets.example.yaml deploy/wuolalt/secrets.yaml
   # fill in deploy/wuolalt/secrets.yaml
   sops --encrypt deploy/wuolalt/secrets.yaml > deploy/wuolalt/secrets.sops.yaml
   rm deploy/wuolalt/secrets.yaml
   ```

   Commit and merge to `main`. Until `secrets.sops.yaml` exists, Flux reports the `wuolalt` Kustomization as failed and deploys nothing.
6. In Cloudflare, give the tunnel the public hostname with the service `http://web:80`, and add a Cache Rule that bypasses the cache for the whole hostname.
7. Point an external uptime check at the site.

## Checking it

```sh
flux get kustomizations            # wuolalt is Ready once every pod is
flux get images all
kubectl -n wuolalt get pods
kubectl -n wuolalt logs deploy/web --all-containers
curl -sI https://<domain>/ | grep -i cf-cache-status   # DYNAMIC or BYPASS, never HIT
```

## Running it

- **Load the catalogue**: `kubectl -n wuolalt exec -i deploy/web -- node build/load-catalogue.js - < catalogue.json`
- **Appoint an Administrator**, after they open an account: `kubectl -n wuolalt exec deploy/web -- node build/appoint-administrator.js <email>`
- **Migrations** run by themselves, before web and worker start.
- **Change a setting**: edit `config.env` and merge. web and worker restart.
- **Change a secret**: `sops deploy/wuolalt/secrets.sops.yaml` on a machine with the age key (`SOPS_AGE_KEY_FILE=~/age.key`), and merge. Then run `kubectl -n wuolalt rollout restart deploy`, since a changed secret restarts nothing. `POSTGRES_PASSWORD` is only read when the database is first created: to change it, also run `ALTER USER` in PostgreSQL.
- **Hold or go back to a version**: `flux suspend image update wuolalt`, then set `newTag` in `deploy/wuolalt/kustomization.yaml` and merge. Going back doesn't undo migrations.

The database is on the laptop's only disk. Until the backups (#50) exist, losing the disk loses it.

## How a merge is deployed

CI pushes the image as `main-<run number>-<commit>`. Within about 5 minutes Flux finds the highest run number and commits its tag to `main` with `[skip ci]`, because building that commit would make another image, and so on forever. Flux then applies it. Everything is fetched from the laptop; nothing connects to it.

## Trying a change to the manifests

Use k3d with its own kubeconfig, a throwaway `secrets.sops.yaml` replaced by a plain Secret file, and `kubectl apply -k deploy/wuolalt`. cloudflared crash-loops without a real token; use `kubectl -n wuolalt port-forward deploy/web 3000` instead.
