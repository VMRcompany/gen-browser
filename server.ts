// Allow self-signed and expired SSL certificates securely in proxy query fetches
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

function unescapeHtml(safe: string): string {
  if (!safe) return "";
  return safe
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

async function fetchSearch(query: string): Promise<SearchResult[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  // Multi-engine search strategy for high availability & CAPTCHA bypass
  const engines = [
    { name: "google", url: `https://www.google.com/search?gbv=1&hl=ru&q=${encodeURIComponent(cleanQuery)}` },
    { name: "duckduckgo", url: `https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanQuery)}` },
    { name: "ask", url: `https://www.ask.com/web?q=${encodeURIComponent(cleanQuery)}` }
  ];

  for (const engine of engines) {
    try {
      console.log(`[Search] Querying engine "${engine.name}" for "${cleanQuery}"...`);
      const response = await fetch(engine.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
          "Cache-Control": "max-age=0"
        }
      });

      if (!response.ok) {
        console.warn(`[Search] Engine ${engine.name} returned HTTP ${response.status}`);
        continue;
      }

      const html = await response.text();
      
      // Strict anti-bot/CAPTCHA/rate-limiting detection
      const isBlocked = html.includes("/recaptcha/") || 
                        html.includes("captcha") || 
                        html.includes("robot") || 
                        html.includes("ddg-captcha") || 
                        html.includes("Checking your browser") ||
                        html.includes("cf-challenge-") ||
                        html.includes("ddg_limit") ||
                        html.includes("automated requests");
                        
      if (isBlocked) {
        console.warn(`[Search] Engine ${engine.name} blocked request with bot-detection.`);
        continue;
      }

      const results: SearchResult[] = [];

      if (engine.name === "google") {
        // Parse Google gbv=1 simple HTML structure
        // Div elements containing search results are usually split on 'class="ZINbbc ' or '<div class="g">'
        const blocks = html.split(/class="ZINbbc[^"]*"/);
        
        for (let i = 1; i < blocks.length; i++) {
          const block = blocks[i];
          
          // Google redirects plain links through '/url?q=URI&sa=...'.
          const urlMatch = block.match(/href="\/url\?q=([^&"]+)/);
          if (!urlMatch) continue;
          
          let rawUrl = urlMatch[1];
          let directUrl = decodeURIComponent(rawUrl);
          if (directUrl.startsWith("/search") || directUrl.startsWith("https://accounts.google")) {
            continue;
          }

          // Fetch parsed result title inside <h3> or <div> class containing BNeawe
          let title = "";
          const h3Match = block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
          if (h3Match) {
            title = h3Match[1].replace(/<[^>]+>/g, "").trim();
          } else {
            const bneaweMatch = block.match(/<div[^>]*class="[^"]*BNeawe[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
            if (bneaweMatch) {
              title = bneaweMatch[1].replace(/<[^>]+>/g, "").trim();
            }
          }
          if (!title || title.includes("Картинки по запросу") || title.includes("Похожие запросы")) {
            continue;
          }

          // Fetch snippet: typically secondary or tertiary BNeawe blocks
          let snippet = "";
          const bneaweAll = [...block.matchAll(/<div[^>]*class="[^"]*BNeawe[^"]*"[^>]*>([\s\S]*?)<\/div>/gi)];
          if (bneaweAll.length > 1) {
            for (let j = 1; j < bneaweAll.length; j++) {
              const text = bneaweAll[j][1].replace(/<[^>]+>/g, "").trim();
              if (text && text.length > 20 && text !== title && !text.includes(" минут назад") && !text.includes(" часов назад") && !text.includes(" дней назад")) {
                snippet = text;
                break;
              }
            }
          }

          results.push({
            title: unescapeHtml(title),
            url: directUrl,
            snippet: unescapeHtml(snippet)
          });
        }
      } 
      else if (engine.name === "duckduckgo") {
        const blocks = html.split('class="result__body"');
        for (let i = 1; i < blocks.length; i++) {
          const block = blocks[i].split('</div>\n</div>')[0];
          const titleMatch = block.match(/<a[^>]*class="[^"]*result__title[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
          
          if (titleMatch) {
            let rawHref = titleMatch[1];
            let title = titleMatch[2].replace(/<[^>]+>/g, "").trim();
            let directUrl = rawHref;
            
            if (rawHref.includes("uddg=")) {
              try {
                const queryParams = rawHref.split("uddg=")[1];
                if (queryParams) {
                  const encUrl = queryParams.split("&")[0];
                  directUrl = decodeURIComponent(encUrl);
                }
              } catch (e) {}
            } else {
              if (rawHref.startsWith("//")) directUrl = "https:" + rawHref;
              else if (rawHref.startsWith("/")) directUrl = "https://duckduckgo.com" + rawHref;
            }
            
            let snippet = "";
            const snippetMatch = block.match(/<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/i)
                              || block.match(/<div[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
            if (snippetMatch) {
              snippet = snippetMatch[1].replace(/<[^>]+>/g, "").trim();
            }
            results.push({
              title: unescapeHtml(title),
              url: directUrl,
              snippet: unescapeHtml(snippet)
            });
          }
        }
      }
      else if (engine.name === "ask") {
        const blocks = html.split('class="PartialSearchResults-item"');
        for (let i = 1; i < blocks.length; i++) {
          const block = blocks[i];
          const urlMatch = block.match(/href="([^"]+)"/i);
          const titleMatch = block.match(/class="[^"]*PartialSearchResults-item-title-link[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
          
          if (urlMatch && titleMatch) {
            let url = urlMatch[1];
            let title = titleMatch[1].replace(/<[^>]+>/g, "").trim();
            if (url.startsWith("/")) {
              url = "https://www.ask.com" + url;
            }
            
            let snippet = "";
            const snippetMatch = block.match(/class="[^"]*PartialSearchResults-item-abstract[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
            if (snippetMatch) {
              snippet = snippetMatch[1].replace(/<[^>]+>/g, "").trim();
            }
            
            results.push({
              title: unescapeHtml(title),
              url: url,
              snippet: unescapeHtml(snippet)
            });
          }
        }
      }

      if (results.length > 0) {
        console.log(`[Search] Success! Captured ${results.length} results from engine "${engine.name}"`);
        return results;
      }
    } catch (err: any) {
      console.error(`[Search] Error querying engine ${engine.name}:`, err?.message);
    }
  }

  // Final emergency fallback list when all scraping routes are rate-limited / captcha-blocked
  console.warn(`[Search] Alert: All search scraper engines failed/blocked for "${cleanQuery}". Returning self-navigating links.`);
  return [
    {
      title: `Искать "${cleanQuery}" напрямую в Google (в новой вкладке)`,
      url: `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`,
      snippet: "Кликните сюда, чтобы выполнить поиск напрямую в Google в новой независимой вкладке без проксирования."
    },
    {
      title: `Искать "${cleanQuery}" в поисковой системе Bing`,
      url: `https://www.bing.com/search?q=${encodeURIComponent(cleanQuery)}`,
      snippet: "Альтернативный защищенный поиск в Microsoft Bing через прокси-соединение."
    },
    {
      title: `Открыть поиск Яндекс по запросу "${cleanQuery}"`,
      url: `https://yandex.ru/search/?text=${encodeURIComponent(cleanQuery)}`,
      snippet: "Полнофункциональный поиск Яндекса откроется в режиме прокси-браузера."
    }
  ];
}

function renderGoogleResultsPage(query: string, results: SearchResult[]): string {
  // Directly interpolate search results inside the HTML template with no client-side evaluation issues
  const resultsHtml = results.map((item) => {
    const domain = item.url.startsWith("http") ? item.url.split("/")[2] : "";
    const faviconUrl = domain ? `https://www.google.com/s2/favicons?sz=32&domain=${domain}` : '';
    const proxiedUrl = `/api/proxy?url=${encodeURIComponent(item.url)}`;
    
    return `
      <div class="result-item">
        <div class="result-url-header">
          ${faviconUrl ? `<img class="result-domain-icon" src="${faviconUrl}" onerror="this.style.display='none'">` : ''}
          <span>${item.url}</span>
        </div>
        <a class="result-title-link" href="${proxiedUrl}">${item.title}</a>
        <div class="result-snippet">${item.snippet || 'Описание веб-страницы отсутствует.'}</div>
      </div>
    `;
  }).join("\n");

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${query} — Поиск в GenBrowser</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap');
    body {
      font-family: 'Inter', -apple-system, sans-serif;
      margin: 0;
      padding: 0;
      background-color: #ffffff;
      color: #202124;
    }
    header {
      border-bottom: 1px solid #e1e3e6;
      padding: 1.25rem 2rem 0.5rem 2rem;
      position: sticky;
      top: 0;
      background: white;
      z-index: 10;
    }
    .header-top {
      display: flex;
      align-items: center;
      gap: 1.5rem;
      margin-bottom: 0.75rem;
    }
    .logo {
      font-weight: 700;
      font-size: 1.4rem;
      letter-spacing: -0.5px;
      text-decoration: none;
      display: flex;
      align-items: center;
    }
    .logo-g1 { color: #4285F4; }
    .logo-o1 { color: #EA4335; }
    .logo-o2 { color: #FBBC05; }
    .logo-g2 { color: #4285F4; }
    .logo-l { color: #34A853; }
    .logo-e { color: #EA4335; }
    .logo-sub {
      font-size: 0.65rem;
      background: #e0f2fe;
      color: #0369a1;
      padding: 0.15rem 0.35rem;
      border-radius: 4px;
      margin-left: 0.35rem;
      font-weight: 600;
      letter-spacing: 0;
    }
    .search-box {
      flex: 1;
      max-width: 630px;
      display: flex;
      align-items: center;
      background: #ffffff;
      border: 1px solid #dfe1e5;
      box-shadow: 0 1px 4px rgba(32,33,36,0.12);
      border-radius: 24px;
      padding: 0.25rem 1rem;
      transition: all 0.1s;
    }
    .search-box:hover, .search-box:focus-within {
      box-shadow: 0 1px 6px rgba(32,33,36,0.2);
    }
    .search-input {
      flex: 1;
      border: none;
      outline: none;
      font-size: 0.95rem;
      padding: 0.4rem;
    }
    .search-btn {
      background: none;
      border: none;
      cursor: pointer;
      color: #4285F4;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0.4rem;
    }
    .tabs {
      display: flex;
      gap: 1.5rem;
      font-size: 0.85rem;
      color: #5f6368;
      padding-top: 0.25rem;
      margin-left: 10rem;
    }
    .tab {
      cursor: pointer;
      padding-bottom: 0.5rem;
      border-bottom: 3px solid transparent;
      user-select: none;
    }
    .tab.active {
      color: #1a73e8;
      border-bottom-color: #1a73e8;
      font-weight: 500;
    }
    main {
      padding: 1.5rem 2rem 5rem 12rem;
      max-width: 652px;
    }
    .stats {
      font-size: 0.8rem;
      color: #70757a;
      margin-bottom: 1.5rem;
    }
    .results-list {
      display: flex;
      flex-direction: column;
      gap: 1.75rem;
    }
    .result-item {
      display: flex;
      flex-direction: column;
    }
    .result-url-header {
      font-size: 0.75rem;
      color: #202124;
      margin-bottom: 0.25rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }
    .result-domain-icon {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #f1f3f4;
      display: inline-block;
      object-fit: contain;
    }
    .result-title-link {
      font-size: 1.25rem;
      color: #1a0dab;
      text-decoration: none;
      font-weight: 400;
      margin-bottom: 0.25rem;
      line-height: 1.3;
    }
    .result-title-link:hover {
      text-decoration: underline;
    }
    .result-snippet {
      font-size: 0.875rem;
      line-height: 1.58;
      color: #4d5156;
      word-wrap: break-word;
    }
    .no-results {
      padding: 3rem 0;
      text-align: center;
      color: #5f6368;
    }
    @media (max-width: 768px) {
      header { padding: 1rem; }
      .tabs { margin-left: 0; }
      main { padding: 1rem; }
    }
  </style>
</head>
<body>
  <header>
    <div class="header-top">
      <a href="/?home=1" class="logo" onclick="goHome(event)">
        <span class="logo-g1 font-bold" style="color: #3b82f6;">Gen</span>
        <span class="logo-o1" style="color: #475569;">Browser</span>
        <span class="logo-sub" style="background-color: #f0fdf4; color: #166534; font-weight: 600;">Без капчи</span>
      </a>
      
      <form action="/api/proxy" method="GET" class="search-box" id="plain-search-form">
        <input type="text" id="plain-search-input" class="search-input" value="${query.replace(/"/g, '&quot;')}" placeholder="Введите поисковый запрос...">
        <button type="submit" class="search-btn" onclick="submitSearch(event)">
          <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
          </svg>
        </button>
      </form>
    </div>
    
    <div class="tabs" style="align-items: center; gap: 1rem; flex-wrap: wrap;">
      <div class="tab active" style="font-weight: 600; color: #1e293b;">Все результаты</div>
      <div class="tab" style="background-color: #fef2f2; border: 1px solid #fee2e2; border-radius: 6px; padding: 0.25rem 0.6rem;"><a href="https://yandex.ru/search/?text=${encodeURIComponent(query)}" target="_blank" style="text-decoration: none; color: #dc2626; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">Открыть в Яндекс ↗</a></div>
      <div class="tab" style="background-color: #eff6ff; border: 1px solid #dbeafe; border-radius: 6px; padding: 0.25rem 0.6rem;"><a href="https://www.google.com/search?q=${encodeURIComponent(query)}" target="_blank" style="text-decoration: none; color: #2563eb; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">Открыть в Google ↗</a></div>
      <div class="tab" style="background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 6px; padding: 0.25rem 0.6rem;"><a href="https://duckduckgo.com/?q=${encodeURIComponent(query)}" target="_blank" style="text-decoration: none; color: #d97706; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">Открыть в DuckDuckGo ↗</a></div>
    </div>
  </header>
  
  <main>
    <div class="stats">Поиск по запросу "${query}". Результатов: примерно ${results.length || 0} найденных совпадений.</div>
    
    <div class="results-list">
      ${resultsHtml}
      
      ${results.length === 0 ? `
        <div class="no-results">
          <h3>Ничего не найдено</h3>
          <p>Попробуйте поискать что-то менее специфичное или проверьте правильность написания слов.</p>
        </div>
      ` : ""}
    </div>
  </main>
  
  <script>
    document.getElementById('plain-search-form').addEventListener('submit', submitSearch);

    function submitSearch(e) {
      e.preventDefault();
      const q = document.getElementById('plain-search-input').value.trim();
      if (!q) return;
      
      const newSearchUrl = "https://yandex.ru/search/?text=" + encodeURIComponent(q);
      
      // Post navigation message to parent web app (GenBrowser)
      window.parent.postMessage({ 
        type: "BROWSER_NAVIGATE", 
        url: newSearchUrl 
      }, "*");
    }
    
    function goHome(e) {
      e.preventDefault();
      window.parent.postMessage({ 
        type: "BROWSER_NAVIGATE", 
        url: "about:blank" 
      }, "*");
    }
  </script>
</body>
</html>`;
}

function resolveUrl(urlStr: string, baseUrl: string): string {
  try {
    if (!urlStr || urlStr.startsWith('javascript:') || urlStr.startsWith('#') || urlStr.startsWith('data:')) {
      return urlStr;
    }
    return new URL(urlStr, baseUrl).toString();
  } catch (err) {
    return urlStr;
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // 1. API: Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // 1.5. Proxy Auto-Recovery Middleware: Captures and redirects any relative/leaked assets and links that escaped rewriting
  app.use((req, res, next) => {
    // Ignore direct API calls, React components, sourcemaps and dev server assets
    const isSpecialPath = req.path.startsWith("/api") || 
                          req.path.startsWith("/src") || 
                          req.path.startsWith("/@") || 
                          req.path.includes("node_modules");
    if (isSpecialPath) {
      return next();
    }

    const referer = (req.headers.referer || "") as string;
    if (referer.includes("/api/proxy?url=")) {
      try {
        const urlParts = referer.split("/api/proxy?url=");
        if (urlParts.length > 1) {
          const rawTargetUrl = decodeURIComponent(urlParts[1]);
          // Resolve request pathname relative to the referrer's target web domain
          const absoluteUrl = resolveUrl(req.url, rawTargetUrl);
          console.log(`[Proxy Recovery] Rerouting leaked relative address: ${req.url} -> Proxy: ${absoluteUrl}`);
          return res.redirect(`/api/proxy?url=${encodeURIComponent(absoluteUrl)}`);
        }
      } catch (err) {
        console.error("Referer recovery middleware error:", err);
      }
    }
    next();
  });

  // 2. API: Web Proxy to bypass X-Frame-Options & CORS
  app.get("/api/proxy", async (req, res) => {
    const targetUrl = req.query.url as string;
    if (!targetUrl) {
      return res.status(400).send("Missing URL parameter");
    }

    // Unified Search Interceptor to bypass automated request identification, captchas & iframe blocks
    const isGoogle = targetUrl.includes("google.com/search") || targetUrl.includes("google.ru/search");
    const isYandex = targetUrl.includes("yandex.ru/search") || targetUrl.includes("yandex.com/search") || targetUrl.includes("ya.ru/search");
    const isDDG = targetUrl.includes("duckduckgo.com") && (targetUrl.includes("/html") || targetUrl.includes("/lite") || targetUrl.includes("q="));

    if (isGoogle || isYandex || isDDG) {
      try {
        const parsedUrl = new URL(targetUrl);
        let q = "";
        let engineName = "google";
        if (isGoogle) {
          q = parsedUrl.searchParams.get("q") || "";
          engineName = "google";
        } else if (isYandex) {
          q = parsedUrl.searchParams.get("text") || parsedUrl.searchParams.get("q") || "";
          engineName = "yandex";
        } else if (isDDG) {
          q = parsedUrl.searchParams.get("q") || "";
          engineName = "duckduckgo";
        }

        if (q) {
          console.log(`[Proxy Search Interceptor] Intercepted query "${q}" from engine "${engineName}"`);
          const results = await fetchSearch(q);
          const customHtml = renderGoogleResultsPage(q, results);
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.setHeader("X-Frame-Options", "ALLOWALL");
          res.setHeader("Content-Security-Policy", "frame-ancestors 'self' *;");
          res.setHeader("Access-Control-Allow-Origin", "*");
          return res.send(customHtml);
        }
      } catch (err) {
        console.error("Custom search interceptor error:", err);
      }
    }

    try {
      const response = await fetch(targetUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7"
        }
      });

      const contentType = response.headers.get("content-type") || "";

      if (contentType.includes("text/html") || contentType.includes("application/xhtml+xml")) {
        let html = await response.text();

        // Inject script to override frame-busting protections and send message on navigation
        const scriptInjection = `
          <script>
            try {
              // Override frame-busting properties
              Object.defineProperty(window, 'top', { get: () => window.self });
              Object.defineProperty(window, 'parent', { get: () => window.self });

              // Intercept the links and dispatch navigation message to parent GenBrowser
              document.addEventListener('click', function(e) {
                const target = e.target.closest('a');
                if (target && target.href) {
                  const href = target.href;
                  if (href.startsWith('javascript:') || href.startsWith('#')) return;

                  // Resolve relative href to absolute
                  let absoluteUrl = href;
                  try {
                    absoluteUrl = new URL(href, document.baseURI || window.location.href).href;
                  } catch (err) {}

                  // Send message to parent
                  if (!absoluteUrl.includes('/api/proxy?url=')) {
                    e.preventDefault();
                    window.parent.postMessage({ type: 'BROWSER_NAVIGATE', url: absoluteUrl }, '*');
                  }
                }
              }, true);

              // Intercept GET form submissions and map to postMessage
              document.addEventListener('submit', function(e) {
                const form = e.target.closest('form');
                if (form) {
                  const action = form.action || window.location.href;
                  const method = (form.method || 'GET').toUpperCase();
                  if (method === 'GET') {
                    e.preventDefault();
                    const formData = new FormData(form);
                    const params = new URLSearchParams();
                    for (const [key, value] of formData.entries()) {
                      params.append(key, value.toString());
                    }
                    try {
                      const actionUrl = new URL(action);
                      actionUrl.search = params.toString();
                      window.parent.postMessage({ type: 'BROWSER_NAVIGATE', url: actionUrl.toString() }, '*');
                    } catch (err) {}
                  }
                }
              }, true);
            } catch (err) {
              console.error("GenBrowser injected script error:", err);
            }
          </script>
        `;

        // Inject script as early as possible
        if (html.includes("<head>")) {
          html = html.replace("<head>", `<head>${scriptInjection}`);
        } else if (html.includes("<body>")) {
          html = html.replace("<body>", `<body>${scriptInjection}`);
        } else {
          html = scriptInjection + html;
        }

        // Rewrite relative URLs in elements
        html = html.replace(/(<(link|img|script|source|audio|video|embed|iframe)\s+[^>]*(src|href)=["'])([^"']*)(["'])/gi, (match, prefix, tag, attr, val, suffix) => {
          if (val.startsWith('data:') || val.startsWith('javascript:') || val.startsWith('#')) {
            return match;
          }
          const absoluteVal = resolveUrl(val, targetUrl);
          if (tag.toLowerCase() === 'iframe') {
            return `${prefix}/api/proxy?url=${encodeURIComponent(absoluteVal)}${suffix}`;
          }
          return `${prefix}${absoluteVal}${suffix}`;
        });

        // Rewrite style background-images
        html = html.replace(/(url\(['"]?)([^'")]+)(['"]?\))/gi, (match, p1, p2, p3) => {
          if (p2.startsWith('data:') || p2.startsWith('http') || p2.startsWith('//')) {
            return match;
          }
          const absoluteVal = resolveUrl(p2, targetUrl);
          return `${p1}${absoluteVal}${p3}`;
        });

        // Rewrite links <a> to route back through our proxy
        html = html.replace(/(<a\s+[^>*]href=["'])([^"']*)(["'])/gi, (match, prefix, val, suffix) => {
          if (val.startsWith('#') || val.startsWith('javascript:')) {
            return match;
          }
          const absoluteVal = resolveUrl(val, targetUrl);
          return `${prefix}/api/proxy?url=${encodeURIComponent(absoluteVal)}${suffix}`;
        });

        // Rewrite form actions
        html = html.replace(/(<form\s+[^>]*action=["'])([^"']*)(["'])/gi, (match, prefix, val, suffix) => {
          if (val.startsWith('javascript:')) return match;
          const absoluteVal = resolveUrl(val, targetUrl);
          return `${prefix}/api/proxy?url=${encodeURIComponent(absoluteVal)}${suffix}`;
        });

        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("X-Frame-Options", "ALLOWALL");
        res.setHeader("Content-Security-Policy", "frame-ancestors 'self' *;");
        res.setHeader("Access-Control-Allow-Origin", "*");
        return res.send(html);
      } else {
        // Handle images, stylesheets, scripts, binary items directly by piping them
        const arrayBuffer = await response.arrayBuffer();
        res.setHeader("Content-Type", contentType);
        const cacheControl = response.headers.get("cache-control");
        if (cacheControl) res.setHeader("Cache-Control", cacheControl);
        return res.send(Buffer.from(arrayBuffer));
      }
    } catch (error: any) {
      console.error("Proxy error for URL", targetUrl, error);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      
      const errorMessage = error?.message || "";
      const isDnsError = errorMessage.includes("EAI_AGAIN") || errorMessage.includes("ENOTFOUND") || error?.stack?.includes("getaddrinfo");
      const errDetail = isDnsError 
        ? "Не удалось разрешить IP-адрес хоста (Ошибка DNS). Веб-сайт может быть неактивен, заблокирован или допущен опечатка."
        : "Сервер прокси отклонил подключение или целевой сайт запретил автоматический доступ.";

      res.status(500).send(`
        <html>
          <head>
            <title>Не удается получить доступ к сайту</title>
            <style>
              body { 
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; 
                display: flex; 
                align-items: center; 
                justify-content: center; 
                height: 100vh; 
                margin: 0; 
                background-color: #f8fafc; 
                color: #334155; 
              }
              .card { 
                background: white; 
                padding: 2.5rem 2rem; 
                border-radius: 1rem; 
                box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1); 
                max-width: 480px; 
                text-align: center; 
                border: 1px solid #e2e8f0; 
              }
              .icon {
                width: 64px;
                height: 64px;
                background-color: #fef2f2;
                color: #ef4444;
                border: 1px solid #fee2e2;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                margin: 0 auto 1.5rem auto;
              }
              .icon svg {
                width: 32px;
                height: 32px;
              }
              h1 { 
                font-size: 1.25rem; 
                color: #1e293b; 
                margin-top: 0; 
                margin-bottom: 0.5rem;
                font-weight: 700; 
              }
              p { 
                font-size: 0.875rem; 
                color: #64748b; 
                line-height: 1.6; 
                margin-top: 0;
                margin-bottom: 1rem;
              }
              .url { 
                font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; 
                background: #f1f5f9; 
                color: #475569;
                padding: 0.35rem 0.75rem; 
                border-radius: 0.5rem; 
                word-break: break-all; 
                margin: 0.5rem 0 1.5rem 0; 
                display: inline-block;
                font-size: 0.8rem;
                border: 1px solid #e2e8f0;
              }
              .btn-group {
                display: flex;
                gap: 0.75rem;
                justify-content: center;
                margin-top: 1rem;
              }
              .btn {
                font-size: 0.8125rem;
                font-weight: 600;
                padding: 0.625rem 1.25rem;
                border-radius: 0.5rem;
                cursor: pointer;
                border: none;
                transition: all 0.15s ease-in-out;
                text-decoration: none;
              }
              .btn-primary {
                background-color: #2563eb;
                color: white;
              }
              .btn-primary:hover {
                background-color: #1d4ed8;
              }
              .btn-secondary {
                background-color: #f1f5f9;
                color: #475569;
                border: 1px solid #e2e8f0;
              }
              .btn-secondary:hover {
                background-color: #e2e8f0;
              }
              .badge {
                font-size: 0.6875rem;
                background-color: #fee2e2;
                color: #b91c1c;
                font-weight: 700;
                padding: 0.125rem 0.5rem;
                border-radius: 9999px;
                text-transform: uppercase;
                margin-bottom: 0.75rem;
                display: inline-block;
              }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="icon">
                <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                </svg>
              </div>
              <div class="badge">Ошибка подключения</div>
              <h1>Страница недоступна</h1>
              <p>Не удалось открыть указанный веб-сайт:</p>
              <div class="url">${targetUrl}</div>
              
              <p style="font-size: 0.75rem; text-align: left; background: #fafafa; padding: 0.75rem; border-radius: 0.5rem; border-left: 3px solid #cbd5e1; margin-bottom: 1.5rem;">
                <strong>Причина:</strong> ${errDetail}
              </p>

              <div class="btn-group">
                <button onclick="location.reload()" class="btn btn-secondary">Попробовать снова</button>
                <button onclick="searchQuery()" class="btn btn-primary">Искать в Google</button>
              </div>
              
              <div style="margin-top: 1.25rem;">
                <a href="${targetUrl}" target="_blank" style="font-size: 11px; color: #3b82f6; text-decoration: none; font-weight: 500;">Открыть напрямую на новой вкладке ↗</a>
              </div>
            </div>

            <script>
              function searchQuery() {
                try {
                  const rawUrl = ${JSON.stringify(targetUrl)};
                  let cleanSearch = rawUrl;
                  try {
                    // Try to isolate the plain domain name or path for easier search
                    const parsed = new URL(rawUrl);
                    cleanSearch = parsed.hostname;
                  } catch (e) {}
                  
                  const googleSearchUrl = "https://www.google.com/search?q=" + encodeURIComponent(cleanSearch);
                  
                  // Post navigation message to parent web app
                  window.parent.postMessage({ 
                    type: "BROWSER_NAVIGATE", 
                    url: googleSearchUrl 
                  }, "*");
                } catch (err) {
                  console.error(err);
                }
              }
            </script>
          </body>
        </html>
      `);
    }
  });

  // 3. Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
