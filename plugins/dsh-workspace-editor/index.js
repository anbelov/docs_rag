/**
 * Host half of the workspace editor bundle.
 *
 * The document preview reads files through the Remote API, which exposes no
 * mutation. This plugin adds the one missing capability as an authenticated
 * Fetch route: replace a UTF-8 text file inside the Session workspace, guarded
 * by the version the editor opened, so a concurrent agent edit is not lost
 * silently.
 */

/** Exact route the editor page posts to. */
const WRITE_ROUTE = '/api/workspace-editor.write'

/** Largest text the editor may write, matching the client-side limit. */
const MAX_TEXT_BYTES = 1024 * 1024

export const inject = ['connection', 'fs', 'sessions']

/**
 * Register the write route for the plugin lifetime.
 * @param ctx - Host context carrying the connection, filesystem, and sessions.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: WRITE_ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => writeFile(ctx, request),
  }), 'workspace-editor: write route')
}

/**
 * Replace one text file after checking its version and workspace containment.
 * @param ctx - Host context.
 * @param request - buffered POST request carrying session, path, text, and version.
 * @returns a JSON response: `{ ok: true, version }` or `{ error }`, with the
 *   current text on a version conflict.
 */
async function writeFile(ctx, request) {
  let body
  try {
    body = await request.json()
  } catch {
    return json(400, { error: 'bad-request' })
  }
  const { sessionId, path, text, expectedVersion, force } = body ?? {}
  if (typeof sessionId !== 'string' || typeof path !== 'string' || typeof text !== 'string') {
    return json(400, { error: 'bad-request' })
  }
  if (Buffer.byteLength(text, 'utf8') > MAX_TEXT_BYTES) return json(413, { error: 'too-large' })
  const workspace = ctx.sessions.get(sessionId)?.header.cwd
  if (workspace === undefined) return json(400, { error: 'no-workspace' })
  try {
    const root = await ctx.fs.resolve(workspace)
    const target = await ctx.fs.resolve(path, { cwd: workspace })
    if (!ctx.fs.contains(root, target)) return json(403, { error: 'outside-workspace' })
    const info = await ctx.fs.stat(target)
    if (info === undefined) return json(404, { error: 'not-found' })
    if (info.type !== 'file') return json(400, { error: 'not-a-file' })
    if (force !== true && typeof expectedVersion === 'string' && info.version !== expectedVersion) {
      return json(409, { error: 'conflict', text: await ctx.fs.readText(target), version: info.version })
    }
    const outcome = await ctx.fs.writeText(target, text)
    return json(200, { ok: true, version: outcome.version })
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : 'io-error'
    if (code === 'FS_SANDBOX_DENIED') return json(403, { error: 'sandbox-denied' })
    if (code === 'FS_TOO_LARGE') return json(413, { error: 'too-large' })
    return json(500, { error: code })
  }
}

/**
 * Build one JSON response.
 * @param status - HTTP status code.
 * @param payload - serializable body.
 * @returns the response the route returns.
 */
function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}
