import registry from "../../data/normalized/registry.json";

const sources = [
  "https://www.uscis.gov/sites/default/files/document/questions-and-answers/2025-Civics-Test-128-Questions-and-Answers.pdf",
  "https://www.uscis.gov/civics-questions-and-answers-2008-version",
  "https://www.uscis.gov/citizenship/testupdates",
];
async function check(env) {
  const results = [];
  for (const url of sources) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "CivicsRoom-SourceMonitor/1.0" },
      });
      if (!response.ok) throw Error("HTTP " + response.status);
      const bytes = await response.arrayBuffer();
      const hash = [
        ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      ]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("");
      const key = "source:" + url;
      const previous = env.SOURCES ? await env.SOURCES.get(key, "json") : null;
      const record = {
        url,
        hash,
        checked: new Date().toISOString(),
        changed: !!previous && previous.hash !== hash,
      };
      if (env.SOURCES) {
        if (record.changed)
          await env.SOURCES.put(
            "revision:" + url + ":" + record.checked,
            JSON.stringify(record),
          );
        await env.SOURCES.put(key, JSON.stringify(record));
      }
      results.push(record);
    } catch (error) {
      results.push({ url, error: String(error) });
    }
  }
  return results;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/registry") {
      return Response.json(
        { schema: 1, registry },
        { headers: { "Cache-Control": "no-cache" } },
      );
    }
    if (url.pathname === "/api/source-status") {
      const records = env.SOURCES
        ? await Promise.all(
            sources.map((u) => env.SOURCES.get("source:" + u, "json")),
          )
        : [];
      return Response.json(
        { configured: !!env.SOURCES, records },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(_controller, env) {
    await check(env);
  },
};
