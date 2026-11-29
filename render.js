/* =====================================================================
   RENDER: turns the content (SITE, in script.js) into the HTML of the
   lists: career, education, publications, talks, teaching, activities,
   skills, and the lines under the name.

   It is used twice, so the two can never differ:
   - by the page itself (script.js calls these functions), and
   - by cv/prerender.js when the site is built: it writes the same HTML
     straight into index.html, so search engines and visitors without
     JavaScript get the content too.
   Nothing in here may touch the page (no document, no window): only
   text in, HTML out.
   ===================================================================== */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const yearSpan = (w) => (w.from === w.to ? w.from : `${w.from}–${w.to}`);

// small row of links under an entry: [['Label', 'url'], …]
function linkRow(links) {
  if (!links || !links.length) return '';
  return `<span class="entry-links">${links.map(([label, url]) =>
    `<a href="${esc(url)}"${url.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}${url.startsWith('http') ? '<svg class="i" aria-hidden="true"><use href="#i-out"/></svg>' : ''}</a>`).join('')}</span>`;
}

// Education and career: the rows of a route, newest at the top, each with its lane. Entries that
// overlap an earlier one (a guest position during the PhD, say) get a lane beside the route.
// Months (span in cv-data.js) only place the branches; the text shows years.
function routeRows(entries, prefix) {
  const items = entries.map((e, i) => ({ e, k: `${prefix}-${i}`, from: e.span?.[0] ?? +e.from, to: e.span ? (e.span[1] ?? Infinity) : e.to === 'now' ? Infinity : +e.to + 1 }));
  // lanes: the first lane that is free when the entry starts; the branch leaves from the lane beside it
  const laneEnd = [];
  [...items].sort((a, b) => a.from - b.from).forEach((it) => {
    let l = laneEnd.findIndex((end) => end <= it.from + 0.001);
    if (l < 0) l = laneEnd.length;
    laneEnd[l] = it.to;
    it.lane = l;
  });
  return [...items].reverse().sort((a, b) => b.from - a.from); // newest start at the top
}
const routeHTML = (rows) => rows.map(({ e, k, lane }) => `
    <li data-k="${k}"${lane ? ` class="branch" style="--lane:${lane}"` : ''}>
      <span class="tl-years">${esc(yearSpan(e))}</span>
      <div class="tl-body">
        <h3>${esc(e.title)}</h3>
        <p class="tl-org">${esc(e.org)} <span class="tl-place">${esc(e.place)}</span></p>
        ${e.text ? `<p class="tl-text">${esc(e.text)}</p>` : ''}
        ${e.award ? `<p class="award"><svg class="i" aria-hidden="true"><use href="#i-award"/></svg>${esc(e.award)}</p>` : ''}
        ${linkRow(e.links)}
      </div>
    </li>`).join('');

// "Journal 26(4), 1321–1326" from the structured fields
const venueOf = (p) => p.school ? p.school
  : `${p.journal}${p.volume ? ` ${p.volume}${p.issue ? `(${p.issue})` : ''}` : ''}${p.pages ? `, ${p.pages}` : ''}`;
const linkOf = (p) => p.url || `https://doi.org/${p.doi}`;

// Photos also come as WebP (a third smaller), with the original as the fallback. cv/tex2web.py only
// lists a WebP (p.webp) when the file really exists, so a missing one never shows a broken image.
const webp = (p) => (p.webp ? `<picture><source srcset="${esc(p.webp)}" type="image/webp">` : '');

// Publications grouped by year, your name in bold
function publicationsHTML() {
  const years = [...new Set(SITE.publications.map((p) => p.year))].sort((a, b) => b - a);
  // keep every name together ("R. Peters" never breaks after the initial), and put your own name in bold
  const bold = (authors) => esc(authors).replace(esc(SITE.me), `<strong>${esc(SITE.me)}</strong>`).replace(/(\S) (?=\S)(?![^<]*>)/g, (m, c) => (c === ',' ? m : `${c} `));
  return years.map((y) => `
    <div class="pub-year">
      <h3>${y}</h3>
      <ol>${SITE.publications.filter((p) => p.year === y).map((p) => `
        <li data-p="${SITE.publications.indexOf(p)}"${p.image ? ' class="has-img"' : ''}>
          ${p.image ? `<a class="pub-img" href="${esc(linkOf(p))}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"${p.imagecredit ? ` title="${esc(p.imagecredit)}"` : ''}>${webp(p)}<img src="${esc(p.image)}" alt="" loading="lazy" decoding="async">${p.webp ? '</picture>' : ''}</a>` : ''}
          <div class="pub-text">
          <a class="pub-title" href="${esc(linkOf(p))}" target="_blank" rel="noopener">${esc(p.title)}</a>
          <p class="pub-authors">${bold(p.authors)}</p>
          <p class="pub-venue"><span class="pub-type">${esc(p.type)}</span> ${esc(venueOf(p))}</p>
          <p class="pub-cite"><button type="button" data-cite="text" data-i="${SITE.publications.indexOf(p)}">Copy citation</button><button type="button" data-cite="bib" data-i="${SITE.publications.indexOf(p)}">BibTeX</button></p>
          </div>
        </li>`).join('')}</ol>
    </div>`).join('');
}

// Talks, posters and awards grouped by year
const rolesOf = (t) => t.roles || [{ type: t.type, title: t.title }];
const typeLabel = (type) => `<span class="pub-type ${type === 'Award' ? 'award-type' : ''}">${esc(type)}</span>`;

function talksHTML() {
  const list = SITE.talks;
  const years = [...new Set(list.map((t) => t.year))].sort((a, b) => b - a);
  const heading = (text, url) => (url ? `<a class="pub-title" href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : `<span class="pub-title">${esc(text)}</span>`);
  return years.map((y) => `
    <div class="pub-year">
      <h3>${y}</h3>
      <ol>${list.filter((t) => t.year === y).map((t) => {
        const roles = rolesOf(t);
        // the event first, then what was done there
        const body = `${heading(t.where, t.url)}${roles.map((r) => `<p class="talk-role">${typeLabel(r.type)} ${esc(r.title)}</p>`).join('')}`;
        return `
        <li data-t="${list.indexOf(t)}">${body}</li>`;
      }).join('')}</ol>
    </div>`).join('');
}

// The smaller pieces, by the id of the element they go into
function contentHTML() {
  // [Text](url) → link
  const linkify = (t) => esc(t).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`);
  const place = SITE.places[SITE.workBase];
  const [ny, nm] = SITE.now.updated.split('-').map(Number);
  const out = {
    heroLines: SITE.headline.map((l) => `<span>${linkify(l)}</span>`).join(''),
    heroPlace: esc(SITE.location || `${place.city}, ${place.country}`),
    basedIn: esc(`${place.city}, ${place.country}`), // "Based in" in About follows the place as well
    keywords: SITE.keywords.map((k) => `<li>${esc(k)}</li>`).join(''),
    nowDate: esc(`Updated ${new Date(ny, nm - 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' })}`),
    skillList: Object.entries(SITE.skills).map(([group, items]) =>
      `<dt>${esc(group)}</dt><dd>${items.map(esc).join(', ')}</dd>`).join(''),
    // teaching and thesis students, from cv.tex
    courseList: SITE.teaching.map((c) =>
      `<li><div><span class="name">${esc(c.title)}</span><span class="where">${esc(yearSpan(c))}</span></div></li>`).join(''),
    studentList: SITE.supervision.map((t) => {
      const title = t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">“${esc(t.title)}”</a>` : `“${esc(t.title)}”`;
      return `<li><div><span class="name">${esc(t.name)}</span><span class="desc">${esc(t.level)}: ${title}</span><span class="where">${t.year}</span></div></li>`;
    }).join(''),
    activityList: SITE.extracurricular.map((a) =>
      `<li><div>
      <span class="name">${esc(a.title)}</span>
      <span class="desc">${esc([a.org, a.text].filter(Boolean).join('. '))}</span>
      <span class="where">${esc([a.years, a.place].filter(Boolean).join(' · '))}</span></div></li>`).join(''),
  };
  // languages from the CV: "German (native)" → "German"
  if (SITE.skills.Languages) out.speaks = esc(SITE.skills.Languages.map((l) => l.replace(/\s*\(.*\)/, '')).join(', '));
  return out;
}

// Everything the build writes into index.html: { element id: its HTML }.
// (Not the contact links: the email address must never be in the HTML file, see script.js.)
function staticHTML() {
  return {
    ...contentHTML(),
    cvList: routeHTML(routeRows(SITE.cv, 'job')),
    eduList: routeHTML(routeRows(SITE.education, 'edu')),
    pubList: publicationsHTML(),
    talkList: talksHTML(),
  };
}
