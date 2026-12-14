# sebjbauer.github.io

Personal website of Sebastian Bauer, live at https://sebjbauer.github.io

- `cv/cv.tex` – the CV. Career, education, publications, talks, teaching and skills on the website all come from it
- `index.html` – page structure, the landscape drawing, and where I am right now (`window.BASE` at the top)
- `style.css` – colours, fonts and layout
- `script.js` – the remaining content (name, headline, links), the live sky and the GPS terminal
- `render.js` – turns the content into the HTML of the lists (used by the page and by the build)
- `extras.js`, `science.js` and the eight files from `badges.js` to `schedule.js` – everything that lives in the
  landscape (`FEATURES.md` lists which file holds what)
- `lens.js` – the magnifying glass over the landscape
- `fonts/` – the two typefaces, served from this site
- `FEATURES.md` – what the site can do, and how to change it

Every push to `main` rebuilds the site (`.github/workflows/pages.yml`): it compiles the CV to `cv.pdf`,
reads it into `cv-data.js` (`cv/tex2web.py`), writes the content into the HTML (`cv/prerender.js`), checks
the page in a real browser, and publishes it.

To look at it locally: `python3 cv/tex2web.py && python3 -m http.server 8080`
