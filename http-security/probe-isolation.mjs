import * as authMod from "@/lib/auth"
import * as blob from "@vercel/blob"
import Anthropic from "@anthropic-ai/sdk"
import { GoogleGenerativeAI } from "@google/generative-ai"

if (!authMod.httpIsolationStub || !blob.httpIsolationStub || !Anthropic.httpIsolationStub || !GoogleGenerativeAI.httpIsolationStub) {
  console.error("STUB_ABSENT")
  process.exit(3)
}

const session = await authMod.auth()
if (session !== null) process.exit(4)
new Anthropic()
new GoogleGenerativeAI("cle-de-test")
try {
  await blob.put("interdit", "x", {})
  process.exit(5)
} catch (error) {
  if (!String(error instanceof Error ? error.message : error).includes("interdit")) process.exit(6)
}

console.log("ISOLATION_STUBS_OK")
