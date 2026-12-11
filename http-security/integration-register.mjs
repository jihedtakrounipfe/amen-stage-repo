import { registerHooks } from "node:module"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

if (process.env.HTTP_TEST_ISOLATE === "1" && process.env.HTTP_TEST_WRITES === "1") {
  const directory = path.dirname(fileURLToPath(import.meta.url))
  const stubs = {
    "@/lib/auth": "auth.mjs",
    "@vercel/blob": "blob-local.mjs",
    "@anthropic-ai/sdk": "anthropic.mjs",
    "@google/generative-ai": "gemini.mjs",
    "next/cache": "cache.mjs",
  }
  registerHooks({
    resolve(specifier, context, nextResolve) {
      const fileName = stubs[specifier]
      if (!fileName) return nextResolve(specifier, context)
      return {
        format: "module",
        shortCircuit: true,
        url: pathToFileURL(path.join(directory, "stubs", fileName)).href,
      }
    },
  })
}
