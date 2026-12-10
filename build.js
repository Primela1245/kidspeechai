const fs = require('fs');
const path = require('path');

const blogDir = path.join(__dirname, 'blog');
const files = fs.readdirSync(blogDir).filter(f => f.endsWith('.html') && f !== 'index.html');

const posts = [];

function parseIsoDurationToSeconds(iso) {
  if (!iso) return null;
  const m = String(iso).match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return null;
  return (parseInt(m[1] || '0', 10) * 3600) + (parseInt(m[2] || '0', 10) * 60) + parseInt(m[3] || '0', 10);
}

function extractVideoObject(html) {
  const scripts = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const s of scripts) {
    try {
      const parsed = JSON.parse(s[1].trim());
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (item && item['@type'] === 'VideoObject') {
          const thumb = Array.isArray(item.thumbnailUrl) ? item.thumbnailUrl[0] : item.thumbnailUrl;
          return {
            title: item.name || '',
            description: item.description || '',
            thumbnailUrl: thumb || '',
            contentUrl: item.contentUrl || '',
            embedUrl: item.embedUrl || '',
            uploadDate: item.uploadDate || '',
            durationSeconds: parseIsoDurationToSeconds(item.duration)
          };
        }
      }
    } catch (_) {}
  }
  return null;
}

for (const file of files) {
  const match = file.match(/^(\d{4}-\d{2}-\d{2})-(.+)\.html$/);
  if (!match) continue;
  const content = fs.readFileSync(path.join(blogDir, file), 'utf8');
  const titleMatch = content.match(/<h1 class="post-title">([\s\S]*?)<\/h1>/);
  const descMatch = content.match(/<meta name="description" content="([^"]*)"/);
  const heroMatch = content.match(/<div class="post-hero (bg-[a-z]+)"><div class="post-hero-emoji">([\s\S]*?)<\/div><\/div>/)
    || content.match(/data-hero-bg="(bg-[a-z]+)"[^>]*data-hero-emoji="([^"]+)"/);
  const video = extractVideoObject(content);
  const hasVideoCard = Boolean(video) || content.includes('id="watch-page-video"');

  posts.push({
    date: match[1],
    slug: match[2],
    filename: file,
    title: titleMatch ? titleMatch[1].trim() : match[2].replace(/-/g, ' '),
    description: descMatch ? descMatch[1].trim() : '',
    bg: heroMatch ? heroMatch[1] : 'bg-pink',
    emoji: heroMatch ? heroMatch[2].trim() : '📚',
    video,
    hasVideoCard
  });
}

posts.sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug));

function formatDate(iso) {
  const d = new Date(iso + 'T12:00:00Z');
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// 1. Inject / Update "Related Parent Guides & Checklists" Internal Cross-Linking Mesh across all blog posts
const pillarFilenames = [
  '2026-10-17-first-100-words-for-toddlers-parent-checklist.html',
  '2026-11-08-total-conceptual-vocabulary-for-bilingual-toddlers-counting-spanish-and-english-words.html',
  '2026-10-21-toddler-points-and-grunts-instead-of-talking-how-to-help.html',
  '2026-11-05-sequence-words-for-kids-first-next-then-last-daily-routine-storytelling-ages-2-to-7.html'
];
const postByFilename = new Map(posts.map(p => [p.filename, p]));

let crossLinkedCount = 0;
for (let i = 0; i < posts.length; i++) {
  const current = posts[i];
  const filePath = path.join(blogDir, current.filename);
  let html = fs.readFileSync(filePath, 'utf8');

  // Pick 6 unique related guides: 2 pillar guides + 4 rotating mesh neighbors so every post gets incoming links
  const related = [];
  const seen = new Set([current.filename]);

  for (const pf of pillarFilenames) {
    if (related.length >= 2) break;
    if (!seen.has(pf) && postByFilename.has(pf)) {
      related.push(postByFilename.get(pf));
      seen.add(pf);
    }
  }

  const offsets = [1, 2, 5, 11, 19, 29, 41];
  for (const off of offsets) {
    if (related.length >= 6) break;
    const candidate = posts[(i + off) % posts.length];
    if (candidate && !seen.has(candidate.filename)) {
      related.push(candidate);
      seen.add(candidate.filename);
    }
  }

  const cardsHtml = related.map(r => `      <a href="/blog/${r.filename}" style="display:block;background:#FFFFFF;border:2px solid #E2DCFF;border-radius:16px;padding:16px 18px;text-decoration:none;color:#1E243B;transition:transform 0.15s ease,box-shadow 0.15s ease;box-shadow:0 4px 12px rgba(30,36,59,0.04)">
        <div style="font-size:12.5px;font-weight:800;color:#4338CA;margin-bottom:6px">${r.emoji} ${formatDate(r.date)}</div>
        <div style="font-family:Fredoka,sans-serif;font-size:16.5px;font-weight:700;line-height:1.35;color:#1E243B;margin-bottom:6px">${r.title}</div>
        <span style="font-size:13.5px;font-weight:800;color:#4338CA">Read Guide &rarr;</span>
      </a>`).join('\n');

  const relatedSection = `<section id="related-parent-guides" class="container" style="margin-top:8px;margin-bottom:32px">
  <div style="background:#F7F4FF;border:2px solid #E2DCFF;border-radius:22px;padding:26px 24px">
    <h2 style="font-family:Fredoka,sans-serif;font-size:22px;font-weight:700;color:#1E243B;margin:0 0 6px">More Toddler Speech &amp; Vocabulary Parent Guides</h2>
    <p style="font-size:14.5px;color:#5A607F;font-weight:600;margin:0 0 18px">Explore related first-word checklists, daily play routines, and milestone guides:</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px">
${cardsHtml}
    </div>
  </div>
</section>\n\n`;

  // Auto-enforce Click-to-Play Poster Facade on /blog/ posts so Googlebot NEVER flags "Video isn't on a watch page"
  // (Canonical pure <video> + VideoObject + og:video live exclusively on our 14 /watch/*.html Watch Pages!)
  html = html.replace(/<meta\s+property="og:video[^"]*"[^>]*\/>\s*\r?\n?/gi, '');
  html = html.replace(
    /<video\b[^>]*poster="https:\/\/kidspeechai\.com\/videos\/thumbs\/([a-zA-Z0-9_-]+)\.jpg"[^>]*>[\s\S]*?<\/video>/gi,
    (_, vid) => `<button type="button" class="ksai-play-facade" data-vid="${vid}" aria-label="Play Kid Speech AI video demo" onclick="(function(b){var id=b.getAttribute('data-vid');var v=document.createElement('video');v.controls=true;v.autoplay=true;v.playsInline=true;v.poster='https://kidspeechai.com/videos/thumbs/'+id+'.jpg';v.width=480;v.height=854;v.style.cssText='width:100%;height:auto;display:block;aspect-ratio:9/16;background:#000';var s=document.createElement('source');s.src='https://kidspeechai.com/videos/'+id+'.mp4';s.type='video/mp4';v.appendChild(s);b.parentNode.replaceChild(v,b);v.play().catch(function(){});})(this)" style="position:relative;display:block;width:100%;padding:0;border:0;background:#000;cursor:pointer;aspect-ratio:9/16;overflow:hidden">\n        <img src="https://kidspeechai.com/videos/thumbs/${vid}.jpg" alt="Watch Kid Speech AI Video Demo" width="480" height="854" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;filter:brightness(0.86)"/>\n        <span style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:linear-gradient(180deg,rgba(15,23,42,0.10) 0%,rgba(15,23,42,0.45) 100%)">\n          <span style="width:76px;height:76px;border-radius:999px;background:rgba(253,224,71,0.95);color:#1E243B;display:flex;align-items:center;justify-content:center;font-size:32px;padding-left:5px;box-shadow:0 12px 30px rgba(0,0,0,0.45)">&#9654;</span>\n          <span style="background:rgba(15,23,42,0.82);color:#FFFFFF;font-family:Fredoka,sans-serif;font-size:14px;font-weight:700;padding:6px 14px;border-radius:999px;border:1.5px solid rgba(255,255,255,0.3)">Tap to Play Video (Sound On)</span>\n        </span>\n      </button>`
  );

  // Remove any previous related-parent-guides section before re-inserting
  html = html.replace(/<section id="related-parent-guides"[\s\S]*?<\/section>\s*/g, '');

  // Inject Above-the-Fold Google Play Trial + Interactive First 100 Words Tracker CTA inside .ai-quick-answer
  html = html.replace(/<div class="qa-cta-row"[\s\S]*?<\/div>\s*/g, '');
  const qaCtaRow = `<div class="qa-cta-row" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px;padding-top:14px;border-top:1px dashed #BFDBFE">
        <a href="https://play.google.com/store/apps/details?id=com.kidspeechai.actionnarrator" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;background:linear-gradient(135deg,#0B6BCB,#4338CA);color:#FFFFFF;font-family:Fredoka,sans-serif;font-size:14.5px;font-weight:700;padding:10px 18px;border-radius:999px;text-decoration:none;box-shadow:0 4px 12px rgba(67,56,202,0.22)">📲 Try Kid Speech AI Free (7-Day Trial on Google Play) &rarr;</a>
        <a href="/blog/2026-10-17-first-100-words-for-toddlers-parent-checklist.html" style="display:inline-flex;align-items:center;gap:6px;background:#FFFFFF;color:#1E243B;border:2px solid #93C5FD;font-family:Fredoka,sans-serif;font-size:14px;font-weight:700;padding:9px 16px;border-radius:999px;text-decoration:none">✅ Free Interactive First 100 Words Tracker</a>
      </div>\n    </div>`;
  html = html.replace(/(<div class="ai-quick-answer">[\s\S]*?<\/p>)\s*<\/div>/, (_, g1) => `${g1}\n      ${qaCtaRow}`);

  if (html.includes('<footer')) {
    html = html.replace('<footer', () => relatedSection + '<footer');
    fs.writeFileSync(filePath, html, 'utf8');
    crossLinkedCount++;
  }
}
console.log(`✅ Injected 6-link internal SEO cross-linking mesh into ${crossLinkedCount} blog posts.`);

const postsHtml = posts.map(p => `<a class="post-card" href="/blog/${p.filename}">
  <div class="post-hero ${p.bg}">${p.emoji}</div>
  <div class="post-body">
    <div class="post-date">${formatDate(p.date)}${p.hasVideoCard ? ' <span style="display:inline-block;background:#4338CA;color:#fff;font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;margin-left:6px;vertical-align:middle">🎬 VIDEO</span>' : ''}</div>
    <div class="post-title">${p.title}</div>
    <p style="font-size:14px;color:var(--text-muted);margin-bottom:10px;line-height:1.5">${p.description}</p>
    <span class="post-link">${p.hasVideoCard ? 'Watch Video &amp; Read Guide' : 'Read Parent Guide'} &rarr;</span>
  </div>
</a>`).join('\n');

const blogIndexPath = path.join(blogDir, 'index.html');
let blogIndexContent = fs.readFileSync(blogIndexPath, 'utf8');
const replacementRegex = /(<div id="posts" class="posts">)[\s\S]*?(<\/div>\s*<\/div>\s*<footer>)/;
if (replacementRegex.test(blogIndexContent)) {
  const newContent = blogIndexContent.replace(replacementRegex, (_, g1, g2) => `${g1}\n${postsHtml}\n${g2}`);
  fs.writeFileSync(blogIndexPath, newContent, 'utf8');
  console.log('✅ Updated blog/index.html statically.');
}

// Update Homepage (index.html) with the 6 newest daily Parent Guides for instant homepage crawl & PageRank
const homeIndexPath = path.join(__dirname, 'index.html');
if (fs.existsSync(homeIndexPath)) {
  let homeContent = fs.readFileSync(homeIndexPath, 'utf8');
  const latestRegex = /(<!-- LATEST_GUIDES_START -->)[\s\S]*?(<!-- LATEST_GUIDES_END -->)/;
  if (latestRegex.test(homeContent)) {
    const latestCards = posts.slice(0, 6).map(p => `      <a class="blog-card" href="/blog/${p.filename}">
        <div>
          <div class="blog-card-emoji">${p.emoji}${p.hasVideoCard ? ' <span style="display:inline-block;background:#4338CA;color:#fff;font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;vertical-align:middle;margin-left:6px">🎬 VIDEO</span>' : ''}</div>
          <h3>${p.title}</h3>
          <p>${p.description}</p>
        </div>
        <span class="more">${p.hasVideoCard ? 'Watch Video &amp; Read Guide' : 'Read Parent Guide'} (${formatDate(p.date)}) &rarr;</span>
      </a>`).join('\n');
    homeContent = homeContent.replace(latestRegex, (_, g1, g2) => `${g1}\n    <div class="blog-grid">\n${latestCards}\n    </div>\n    ${g2}`);
    fs.writeFileSync(homeIndexPath, homeContent, 'utf8');
    console.log('✅ Updated Homepage (index.html) with the 6 newest daily Parent Guides.');
  }
}

// Generate Dedicated Pure Google Video Watch Pages (/watch/<id>.html) from videos/catalog.json
// Fixes Google Search Console "Video isn't on a watch page" by giving every unique video 1 canonical <80-word Watch Page!
const BASE_URL = 'https://kidspeechai.com';
const watchDir = path.join(__dirname, 'watch');
const catalogPath = path.join(__dirname, 'videos', 'catalog.json');
let watchVideos = [];
if (fs.existsSync(catalogPath)) {
  fs.mkdirSync(watchDir, { recursive: true });
  watchVideos = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  for (const v of watchVideos) {
    const watchUrl = `${BASE_URL}/watch/${v.id}.html`;
    const videoUrl = `${BASE_URL}${v.video_path}`;
    const thumbUrl = `${BASE_URL}${v.thumb_path}`;
    const pubDateIso = v.upload_date && v.upload_date.includes('T') ? v.upload_date : `${v.upload_date || '2026-12-01'}T12:00:00+00:00`;
    const relatedPost = (v.used_in_posts && v.used_in_posts.length > 0) ? `/blog/${v.used_in_posts[0]}` : '/blog/';
    const videoObj = {
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: v.title,
      description: v.description,
      thumbnailUrl: [thumbUrl],
      uploadDate: pubDateIso,
      duration: v.duration_iso || `PT${v.duration_seconds || 35}S`,
      contentUrl: videoUrl,
      inLanguage: 'en-US',
      isFamilyFriendly: true,
      publisher: {
        '@type': 'Organization',
        name: 'Kid Speech AI',
        logo: { '@type': 'ImageObject', url: `${BASE_URL}/mascot.png` }
      },
      potentialAction: { '@type': 'WatchAction', target: watchUrl }
    };
    const ytBtn = v.youtube_short_id
      ? `<a class="btn-sec" href="https://www.youtube.com/shorts/${v.youtube_short_id}" target="_blank" rel="noopener">▶️ YouTube Short</a>`
      : '';
    const watchHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>${escapeXml(v.title)} — Watch | Kid Speech AI</title>
<meta name="description" content="${escapeXml(v.description)}"/>
<link rel="canonical" href="${watchUrl}"/>
<meta property="og:title" content="${escapeXml(v.title)}"/>
<meta property="og:description" content="${escapeXml(v.description)}"/>
<meta property="og:type" content="video.other"/>
<meta property="og:url" content="${watchUrl}"/>
<meta property="og:image" content="${thumbUrl}"/>
<meta property="og:video" content="${videoUrl}"/>
<meta property="og:video:type" content="video/mp4"/>
<meta property="og:video:width" content="480"/>
<meta property="og:video:height" content="854"/>
<link rel="icon" type="image/x-icon" href="/favicon.ico"/>
<script type="application/ld+json">
${JSON.stringify(videoObj, null, 2)}
</script>
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;background:#0B0F1F;color:#F8FAFC;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px}
main{width:100%;max-width:460px;text-align:center}
.video-stage{width:100%;max-width:380px;margin:0 auto 16px;border-radius:20px;overflow:hidden;background:#000;box-shadow:0 24px 60px rgba(0,0,0,0.65);border:2px solid rgba(129,140,248,0.4)}
video{width:100%;height:auto;display:block;aspect-ratio:9/16;background:#000}
h1{font-size:19px;line-height:1.3;margin-bottom:8px;color:#FFFFFF}
p.desc{font-size:14px;line-height:1.5;color:#CBD5E1;margin-bottom:16px}
.actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.btn-main{background:linear-gradient(135deg,#22C55E,#16A34A);color:#fff;font-weight:700;font-size:14px;padding:10px 18px;border-radius:999px;text-decoration:none}
.btn-sec{background:rgba(255,255,255,0.1);color:#E2E8F0;border:1px solid rgba(255,255,255,0.2);font-weight:600;font-size:13px;padding:9px 14px;border-radius:999px;text-decoration:none}
</style>
</head>
<body>
<main>
  <div class="video-stage">
    <video controls playsinline preload="metadata" poster="${thumbUrl}" width="480" height="854">
      <source src="${videoUrl}" type="video/mp4"/>
      Your browser does not support HTML5 video.
    </video>
  </div>
  <h1>${escapeXml(v.title)}</h1>
  <p class="desc">${escapeXml(v.description)}</p>
  <div class="actions">
    <a class="btn-main" href="https://play.google.com/store/apps/details?id=com.kidspeechai.actionnarrator" target="_blank" rel="noopener">📲 Try 7 Days Free on Google Play</a>
    <a class="btn-sec" href="${relatedPost}">📖 Read Full Parent Guide</a>
    ${ytBtn}
    <a class="btn-sec" href="/">🏠 Kid Speech AI</a>
  </div>
</main>
</body>
</html>
`;
    fs.writeFileSync(path.join(watchDir, `${v.id}.html`), watchHtml, 'utf8');
  }
  console.log(`✅ Generated ${watchVideos.length} dedicated pure Google Watch Pages in /watch/.`);
}

const sitemapPath = path.join(__dirname, 'sitemap.xml');
const corePages = [
  { loc: '/', changefreq: 'weekly', priority: '1.0' },
  { loc: '/blog/', changefreq: 'daily', priority: '0.9' },
  { loc: '/creators.html', changefreq: 'monthly', priority: '0.8' },
  { loc: '/privacy.html', changefreq: 'monthly', priority: '0.5' },
  { loc: '/terms.html', changefreq: 'monthly', priority: '0.5' }
];

const todayIso = new Date().toISOString().split('T')[0];
let sitemapXml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n';
for (const page of corePages) {
  sitemapXml += `  <url>\n    <loc>${BASE_URL}${page.loc}</loc>\n    <lastmod>${todayIso}</lastmod>\n    <changefreq>${page.changefreq}</changefreq>\n    <priority>${page.priority}</priority>\n  </url>\n`;
}
// Pure Dedicated Watch Pages ONLY carry <video:video> in sitemap.xml (prevents "Video isn't on a watch page"!)
let videoPagesCount = 0;
for (const v of watchVideos) {
  videoPagesCount++;
  const pubDateIso = v.upload_date && v.upload_date.includes('T') ? v.upload_date : `${v.upload_date || '2026-12-01'}T12:00:00+00:00`;
  sitemapXml += `  <url>\n    <loc>${BASE_URL}/watch/${v.id}.html</loc>\n    <lastmod>${v.upload_date || todayIso}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.9</priority>\n`;
  sitemapXml += `    <video:video>\n`;
  sitemapXml += `      <video:thumbnail_loc>${escapeXml(BASE_URL + v.thumb_path)}</video:thumbnail_loc>\n`;
  sitemapXml += `      <video:title>${escapeXml(v.title)}</video:title>\n`;
  sitemapXml += `      <video:description>${escapeXml(v.description)}</video:description>\n`;
  sitemapXml += `      <video:content_loc>${escapeXml(BASE_URL + v.video_path)}</video:content_loc>\n`;
  if (v.duration_seconds) {
    sitemapXml += `      <video:duration>${v.duration_seconds}</video:duration>\n`;
  }
  sitemapXml += `      <video:publication_date>${escapeXml(pubDateIso)}</video:publication_date>\n`;
  sitemapXml += `      <video:family_friendly>yes</video:family_friendly>\n`;
  sitemapXml += `    </video:video>\n  </url>\n`;
}
for (const post of posts) {
  sitemapXml += `  <url>\n    <loc>${BASE_URL}/blog/${post.filename}</loc>\n    <lastmod>${post.date}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${post.hasVideoCard ? '0.9' : '0.8'}</priority>\n  </url>\n`;
}
sitemapXml += '</urlset>\n';
fs.writeFileSync(sitemapPath, sitemapXml, 'utf8');
console.log(`✅ Generated sitemap.xml with ${corePages.length + watchVideos.length + posts.length} URLs + ${videoPagesCount} pure /watch/ Google Video Watch-Page entries.`);

// Generate rss.xml so Google Search Console rss.xml sitemap succeeds with all blog posts
const rssPath = path.join(__dirname, 'rss.xml');
const nowRfc822 = new Date().toUTCString();
let rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.com/2005/Atom">
  <channel>
    <title>Kid Speech AI — Toddler Vocabulary &amp; Late-Talker Parent Guides</title>
    <link>${BASE_URL}/blog/</link>
    <description>Practical, playful parent guides on helping toddlers and kids ages 2 to 7 build vocabulary at home with real-world object naming, action narration, custom family flashcards, and active screen-time routines.</description>
    <language>en-us</language>
    <lastBuildDate>${nowRfc822}</lastBuildDate>
    <atom:link href="${BASE_URL}/rss.xml" rel="self" type="application/rss+xml"/>
`;
for (const post of posts) {
  const pubDate = new Date(post.date + 'T12:00:00Z').toUTCString();
  const postUrl = `${BASE_URL}/blog/${post.filename}`;
  rssXml += `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${postUrl}</link>
      <guid isPermaLink="true">${postUrl}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(post.description)}</description>
    </item>\n`;
}
rssXml += `  </channel>\n</rss>\n`;
fs.writeFileSync(rssPath, rssXml, 'utf8');
console.log(`✅ Generated rss.xml with ${posts.length} items.`);
