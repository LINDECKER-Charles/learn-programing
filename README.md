# Syntaxe

Syntaxe aide à comprendre comment les langages exécutent le code. Le parcours
Rust propose 18 micro-leçons en modales, 53 étapes de démonstration et 54
questions corrigées. Il va de la compilation et de la mémoire à la possession,
aux emprunts, aux durées de vie, aux abstractions et à l’asynchrone.

C#, C et Java apparaissent dans le catalogue comme parcours à venir.

## Démarrage local

Le projet utilise Node.js 26 et Rust 1.93 pour ses images de livraison.
À partir de la racine du dépôt, démarrer l’API dans un terminal.

```powershell
cd backend
cargo run --locked
```

Dans un deuxième terminal, démarrer Angular et Ionic.

```powershell
cd frontend
npm ci
npm start
```

Ouvrir [Syntaxe en local](http://localhost:4200). Le serveur Angular relaie
`/api` vers Axum sur `127.0.0.1:8080`. Si le port est occupé, définir
`$env:BIND_ADDR = '127.0.0.1:18080'` avant `cargo run` et
`$env:SYNTAXE_API_PORT = '18080'` avant `npm start`.

La progression est associée à un profil anonyme propre au navigateur. Elle est
conservée localement et synchronisée avec SQLite quand l’API répond. Les
démonstrations déroulent des exemples préparés, y compris les refus du compilateur.

## Vérification

```powershell
npm --prefix frontend test
npm --prefix frontend run build
cargo test --locked --manifest-path backend/Cargo.toml
cargo clippy --locked --manifest-path backend/Cargo.toml --all-targets -- -D warnings
```

## Déploiement

Les fichiers Compose et le modèle CI/CD suivent l’infrastructure du VPS
et ciblent la branche `dev`. Le modèle reste inactif dans
`deploy/github-actions/`. Voir le [guide de déploiement](deploy/README.md).

