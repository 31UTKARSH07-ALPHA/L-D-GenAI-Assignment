/** Starts an app on a random port and returns a small JSON POST helper. */
export async function startServer(app) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (path, body, raw = false) => {
    const res = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: raw ? body : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { post, close: () => new Promise((r) => server.close(r)) };
}

/** Fake Gemini client that records calls and returns a scripted result. */
export function fakeGeminiClient(behaviour) {
  const calls = [];
  return {
    calls,
    models: {
      async generateContent(req) {
        calls.push(req);
        return behaviour(req);
      },
    },
  };
}
