import { readdirSync, statSync } from "node:fs"
import { spawnSync } from "node:child_process"
import path from "node:path"

const root = process.cwd()
const files = []

function walk(directory) {
  for (const name of readdirSync(directory)) {
    const fullPath = path.join(directory, name)
    if (statSync(fullPath).isDirectory()) {
      walk(fullPath)
      continue
    }
    if (name.endsWith(".test.ts")) files.push(fullPath)
  }
}

walk(path.join(root, "lib"))

if (files.length === 0) {
  console.error("Aucun test unitaire trouve dans lib.")
  process.exit(1)
}

const result = spawnSync(
  process.execPath,
  ["--import", "tsx", "--test", "--test-reporter", "spec", ...files],
  { cwd: root, stdio: "inherit" },
)

process.exit(result.status ?? 1)
