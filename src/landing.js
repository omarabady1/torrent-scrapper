/**
 * Renders the addon landing page shown when the server root is opened.
 *
 * @param {{ name: string, description: string, version: string, types: string[] }} manifest
 * @param {string} manifestUrl
 * @returns {string}
 */
export function renderLandingPage(manifest, manifestUrl) {
  const installUrl = manifestUrl.replace(/^https?:\/\//, 'stremio://')
  const contentTypes = manifest.types
    .map((type) => `<li>${escapeHtml(type)}</li>`)
    .join('')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(manifest.name)}</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center;
    padding: 24px; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    color: #e8e8ef;
    background:
      radial-gradient(60rem 40rem at 20% -10%, #2a2350 0%, transparent 60%),
      radial-gradient(50rem 35rem at 110% 110%, #123a44 0%, transparent 55%),
      #0b0b10;
  }
  main {
    width: 100%; max-width: 620px; padding: 40px;
    border: 1px solid rgba(255,255,255,.09); border-radius: 20px;
    background: rgba(18,18,26,.72);
    box-shadow: 0 24px 60px rgba(0,0,0,.45), 0 2px 0 rgba(255,255,255,.04) inset;
    backdrop-filter: blur(14px);
  }
  .eyebrow {
    margin: 0 0 10px; font-size: 12px; letter-spacing: .18em;
    text-transform: uppercase; color: #9d8cff;
  }
  h1 { margin: 0 0 12px; font-size: 30px; line-height: 1.15; letter-spacing: -.02em; }
  .lede { margin: 0 0 26px; color: #a7a7b8; line-height: 1.6; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
  a.primary, button {
    font: inherit; font-weight: 600; font-size: 14px; cursor: pointer;
    padding: 11px 18px; border-radius: 10px; border: 1px solid transparent;
    text-decoration: none; transition: transform .12s ease, filter .12s ease;
  }
  a.primary {
    color: #0b0b10;
    background: linear-gradient(180deg, #b9aaff, #8f7bff);
    box-shadow: 0 8px 24px rgba(143,123,255,.35);
  }
  button { color: #e8e8ef; background: rgba(255,255,255,.06); border-color: rgba(255,255,255,.12); }
  a.primary:hover, button:hover { transform: translateY(-1px); filter: brightness(1.06); }
  a.primary:active, button:active { transform: translateY(0); }
  code {
    display: block; padding: 12px 14px; border-radius: 10px; overflow-wrap: anywhere;
    font-size: 13px; color: #b9f3e2; background: rgba(0,0,0,.35);
    border: 1px solid rgba(255,255,255,.07);
  }
  .meta { display: flex; gap: 28px; margin-top: 26px; }
  .meta h2 { margin: 0 0 8px; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color: #8a8a9c; }
  .meta ul { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 6px; }
  .meta li {
    padding: 4px 10px; border-radius: 999px; font-size: 12px;
    background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.08);
  }
  .hint { margin: 18px 0 0; font-size: 12px; color: #77778a; }
</style>
</head>
<body>
<main>
  <p class="eyebrow">Stremio addon · v${escapeHtml(manifest.version)}</p>
  <h1>${escapeHtml(manifest.name)}</h1>
  <p class="lede">${escapeHtml(manifest.description)}</p>

  <div class="actions">
    <a class="primary" href="${escapeHtml(installUrl)}">Install in Stremio</a>
    <button id="copy" type="button">Copy manifest URL</button>
  </div>
  <code id="url">${escapeHtml(manifestUrl)}</code>

  <div class="meta">
    <div>
      <h2>Content</h2>
      <ul>${contentTypes}</ul>
    </div>
  </div>

  <p class="hint">Stremio Web and mobile require an HTTPS URL; the desktop app also accepts localhost.</p>
</main>
<script>
  const button = document.getElementById('copy');
  const url = document.getElementById('url').textContent;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url);
      button.textContent = 'Copied';
      setTimeout(() => { button.textContent = 'Copy manifest URL'; }, 1500);
    } catch {
      button.textContent = 'Copy failed';
    }
  });
</script>
</body>
</html>`
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
