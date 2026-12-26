# Déploiement de l’environnement dev

L’edge TLS partagé par `infra-vps` découvre le conteneur Web sur le réseau
Docker externe `edge`. Le serveur Web sert Angular et relaie `/api/*` vers
Axum sur un réseau interne à la pile. Compose conserve SQLite dans le volume
`learn-programing-dev_progress`. Seul l’edge publie des ports sur le VPS.

Les limites mémoire initiales sont de 128 Mio par conteneur. Les journaux d’accès
et métriques des conteneurs rejoignent l’observabilité existante du VPS.
Voir le [contrat des applications d’infra-vps](https://github.com/LINDECKER-Charles/infra-vps/blob/main/docs/APPLICATIONS.md)
et le [guide des labels Caddy](https://github.com/lucaslorentz/caddy-docker-proxy#upstreams).

## Vérification locale

Dans un environnement Docker local isolé, depuis la racine du dépôt.

```bash
bash deploy/build-images.sh local
docker network inspect edge >/dev/null 2>&1 || docker network create edge
export RELEASE=local
docker compose --env-file deploy/.env.example -f deploy/compose.yaml up -d --wait
docker compose --env-file deploy/.env.example -f deploy/compose.yaml exec -T web \
  wget -qO- http://127.0.0.1:8080/api/health
docker compose --env-file deploy/.env.example -f deploy/compose.yaml down
```

Le chemin de santé doit répondre avec `{"status":"ok"}`. Les images utilisent
Node 26 et Rust 1.93 pour la compilation. Le modèle Actions les construit sur
Linux x86_64.

## Activation ultérieure

Le modèle [dev.yml](github-actions/dev.yml) se trouve dans `deploy/github-actions/`.
GitHub charge les workflows placés dans `.github/workflows/`.
Voir la [référence GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#about-yaml-syntax-for-workflows).

1. Préparer un sous-domaine dev qui pointe sur le VPS. Vérifier l’edge avec
   `docker compose -f /opt/edge/compose.yaml ps` et
   `docker network inspect edge`.
2. Créer `/opt/learn-programing/releases` et
   `/opt/learn-programing/.env` sur le VPS. Renseigner `SITE_DOMAIN`
   d’après [.env.example](.env.example). Donner au compte de livraison accès à
   ce répertoire et à Docker Compose. Le script d’activation utilise `flock`.
3. Créer l’environnement GitHub `dev` et limiter les livraisons à la branche
   `dev`. Renseigner les secrets `DEPLOY_SSH_HOST` et `DEPLOY_SSH_USER` pour
   l’accès SSH sur le port 22, `DEPLOY_SSH_KEY` pour la clé dédiée et
   `DEPLOY_SSH_KNOWN_HOSTS` pour la ligne de clé publique de l’hôte vérifiée.
   Renseigner la variable d’environnement GitHub `DEPLOY_SITE_DOMAIN` avec le
   même domaine que `SITE_DOMAIN` sur le VPS.
4. Copier le modèle dans `.github/workflows/dev.yml` sur `dev` pour lancer
   les tests sur les pushes et les PR vers `dev`. Pour autoriser ensuite la
   livraison sur les pushes de `dev`, définir la variable de dépôt
   `DEPLOY_DEV` à `true`.

Le pipeline exécute les tests Angular et Rust, construit les images et vérifie
le routage Web et API. La livraison transfère ces images au VPS par SSH, attend
que la pile réponde, puis vérifie l’accès par l’edge TLS.

## Exploitation

En cas d’échec au démarrage, le script réactive la dernière livraison
réussie quand elle existe. Pour revenir à une autre livraison conservée,
remplacer le SHA dans la commande suivante et l’exécuter sur le VPS.

```bash
release=0123456789abcdef0123456789abcdef01234567
bash "/opt/learn-programing/releases/$release/activate.sh" "$release"
```

Conserver le volume `learn-programing-dev_progress` pendant les livraisons et
les retours arrière. Prévoir une sauvegarde SQLite cohérente hors hôte avant
de conserver des progressions réelles. Le service de sauvegarde existant
d’`infra-vps` couvre les bases PostgreSQL.
