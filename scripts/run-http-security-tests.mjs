/**
 * Suite HTTP de sécurité. Elle est séparée de `npm test`.
 *
 * Lancement, avec une variable fournie par l'appelant, jamais lue depuis un fichier .env :
 *   DATABASE_URL=mysql://fyp_http:unused@127.0.0.1:3308/fyp_engineering_http npm run test:http
 *
 * npm test ne parcourt que les tests dont le nom finit par .test.ts sous lib, et ne consulte pas DATABASE_URL.
 * Cette commande ne lance que les tests du même suffixe sous http-security, un fichier à la fois.
 * Une URL absente, distante, sur 3307, sur mysql:3306, ou qui vise une autre base arrête le processus avant ces tests.
 *
 * Le garde-fou reste obligatoire.
 * Le cycle de vie de la base jetable refuse encore toute connexion.
 * Ce runner active HTTP_TEST_WRITES=1 pour ses tests seulement.
 * Chaque ecriture revérifie la cible avant d'ouvrir une session.
 * Le serveur décrit par http-security/mysql-compose.yml n'est pas démarré ici.
 * Le remplacement des clients externes reste opt-in via HTTP_TEST_ISOLATE=1
 * et n'est pas active par ce runner.
 * Cette etape ne cree pas fyp_engineering_http.
 * Le volume engineering_mysql_data ne sert pas a ces tests.
 */
import { spawnSync } from "node:child_process"
import { readdirSync, statSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

function walk(directory, files) {
  for (const name of readdirSync(directory)) {
    const fullPath = path.join(directory, name)
    if (statSync(fullPath).isDirectory()) {
      walk(fullPath, files)
      continue
    }
    if (name.endsWith(".test.ts")) files.push(fullPath)
  }
}

const preflight = spawnSync(
  process.execPath,
  ["--import", "tsx", path.join(root, "http-security", "preflight.ts")],
  { cwd: root, stdio: "inherit", env: process.env },
)

if ((preflight.status ?? 1) !== 0) {
  process.exit(preflight.status ?? 1)
}

const files = []
walk(path.join(root, "http-security"), files)

if (files.length === 0) {
  console.error("Aucun test HTTP trouve.")
  process.exit(1)
}

const result = spawnSync(
  process.execPath,
  ["--import", "tsx", "--test", "--test-concurrency=1", "--test-reporter", "spec", ...files],
  { cwd: root, stdio: "inherit", env: { ...process.env, HTTP_TEST_WRITES: "1" } },
)

process.exit(result.status ?? 1)
