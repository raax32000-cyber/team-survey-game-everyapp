// Shared helpers for the packaged-release suites.
import { existsSync, symlinkSync } from "node:fs";
import path from "node:path";

// The pinned cf 1.0 writes the release's Build Output as v1; the shared
// runtime reads it from v0. Point v0 at the same files when only v1 exists.
const release = process.env.OSS_RELEASE_DIR;
if (release) {
  const output = path.join(release, ".cloudflare/output");
  if (
    existsSync(path.join(output, "v1")) &&
    !existsSync(path.join(output, "v0"))
  ) {
    symlinkSync("v1", path.join(output, "v0"));
  }
}
export async function api(runtime, role, method, path, body) {
  const init = { role, method };
  if (body !== undefined) {
    init.headers = { "content-type": "application/json" };
    init.body = JSON.stringify(body);
  }
  const response = await runtime.fetch(path, init);
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: response.status, json, text };
}

export function question(
  prompt,
  category,
  shared,
  texts,
  points = [40, 30, 20, 10],
) {
  return {
    prompt,
    category,
    shared,
    answers: texts.map((text, i) => ({ text, points: points[i], alts: [] })),
  };
}
