
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json")));
const output = path.join(ROOT, "cards");

fs.mkdirSync(output, { recursive: true });

const dataPath = path.join(ROOT, "data", "github.json");
const hasRealData = fs.existsSync(dataPath);
const data = hasRealData
  ? JSON.parse(fs.readFileSync(dataPath))
  : {
      commits: 24, pullRequests: 8, issues: 5, stars: 12, repos: 6,
      totalContributions: 156, currentStreak: 4, longestStreak: 12,
      contributionDays: [],
      languages: [
        { name: "JavaScript", percentage: 40, color: "#F1E05A" },
        { name: "Go", percentage: 25, color: "#00ADD8" },
        { name: "Python", percentage: 20, color: "#3572A5" },
        { name: "HTML", percentage: 10, color: "#E34C26" },
        { name: "CSS", percentage: 5, color: "#563D7C" }
      ]
    };

const { github, about, stack, projects, links, theme } = config;

const colors = {
  dark: {
    bg: theme.dark.background,
    border: theme.dark.border,
    text: theme.dark.text,
    muted: theme.dark.secondary,
    accent: "#FF5A5E",
    squares: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"]
  },
  light: {
    bg: theme.light.background,
    border: theme.light.border,
    text: theme.light.text,
    muted: theme.light.secondary,
    accent: theme.accent,
    squares: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"]
  }
};

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;",
  '"': "&quot;", "'": "&apos;"
})[c]);

const rect = (x, y, w, h, fill, r = 5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;

const text = (x, y, value, size = 18, fill = "text", weight = 400) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="var(--${fill})" font-weight="${weight}">${esc(value)}</text>`;

const style = `
<style>
:root {
--bg: COLORS.bg;
--border: COLORS.border;
--text: COLORS.text;
--muted: COLORS.muted;
--accent: COLORS.accent;
}
* { box-sizing: border-box; }
text { font-family: 'JetBrains Mono', 'Courier New', monospace; }
.card { fill:var(--bg); stroke:var(--border); stroke-width:2; }
.label { fill:var(--muted); font-size:12px; letter-spacing:2px; }
.square { transform-box:fill-box; transform-origin:center; animation:pop 11s infinite; }
@keyframes pop {
0%, 8% { opacity:0; transform:scale(.1); }
20%, 80% { opacity:1; transform:scale(1); }
92%,100% { opacity:0; transform:scale(.1); }
}
@media (prefers-reduced-motion:reduce) {
.square { animation:none; opacity:1; transform:none; }
}
</style>`.replaceAll("COLORS", "COLORS");

function svg(width, height, body, c) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<style>
:root {
--bg:${c.bg};--border:${c.border};--text:${c.text};
--muted:${c.muted};--accent:${c.accent};
}
text {font-family:'JetBrains Mono','Courier New',monospace}
.card {fill:var(--bg);stroke:var(--border);stroke-width:2}
.label {fill:var(--muted);font-size:12px;letter-spacing:2px}
.square {animation:pop 12s infinite;transform-box:fill-box;transform-origin:center}
@keyframes pop {
0%,8% {opacity:0;transform:scale(.1)}
20%,80% {opacity:1;transform:scale(1)}
92%,100% {opacity:0;transform:scale(.1)}
}
@media(prefers-reduced-motion:reduce) {
.square {animation:none;opacity:1;transform:none}
}
</style>
${body}</svg>`;
}

function save(name, width, height, body, c) {
  fs.writeFileSync(
    path.join(output, `${name}.svg`),
    svg(width, height, body, c)
  );
}

function base(width, height, c) {
  return `<rect class="card" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="20"/>`;
}

function squareGrid(x, y, cols, rows, size, gap, c, seed = 1) {
  let result = "";
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const level = (row * 7 + col * 13 + seed) % 5;
      result += `<rect class="square" style="animation-delay:${(row * cols + col) * .009}s" x="${x + col * (size + gap)}" y="${y + row * (size + gap)}" width="${size}" height="${size}" rx="2" fill="${c.squares[level]}"/>`;
    }
  }
  return result;
}



async function portrait(c) {
  const avatar = path.join(ROOT, "avatar.jpeg");
  if (!fs.existsSync(avatar)) return "";

  try {
    const { data: pixels, info } = await sharp(avatar)
      .resize(40, 40, { fit: "cover", position: "centre" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    let result = "";

    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const i = (y * info.width + x) * info.channels;
        const brightness =
          (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;

        const level = Math.max(
          0,
          Math.min(4, Math.floor(brightness / 52))
        );

        result += `<rect x="${x * 8}" y="${y * 8}" width="6.5" height="6.5" rx="1.5" fill="${c.squares[4 - level]}"/>`;
      }
    }

    return result;
  } catch (error) {
    console.log("Portrait error:", error.message);
    return "";
  }
}



async function render() {
  for (const [mode, c] of Object.entries(colors)) {
    console.log(`Rendering ${mode} cards...`);

    // HEADER
    const face = await portrait(c);
    let header = base(1280, 420, c);

    header += `<g transform="translate(45 45)">${face || squareGrid(0, 0, 40, 40, 6, 2, c)}</g>`;
    header += text(430, 155, github.name.toUpperCase(), 58, "text", 800);
    header += squareGrid(430, 185, 60, 4, 5, 4, c, 3);
    header += text(435, 270, github.role, 20, "muted");
    header += text(435, 310, `⌖ ${github.location}`, 17, "muted");
    header += text(435, 365, "GITHUB PROFILE / DEVELOPER", 13, "accent");
    save(`header-${mode}`, 1280, 420, header, c);

    // ABOUT
    let aboutCard = base(1280, 300, c);
    aboutCard += text(35, 45, "01 / ABOUT ME", 15, "accent", 700);
    aboutCard += `<path d="M55 85 V245" stroke="var(--muted)" stroke-width="2" stroke-dasharray="5 6"/>`;
    about.forEach((item, i) => {
      const y = 100 + i * 43;
      aboutCard += `<circle cx="55" cy="${y - 5}" r="5" fill="var(--accent)"/>`;
      aboutCard += text(85, y, `commit ${String(i + 1).padStart(4, "0")}`, 13, "muted");
      aboutCard += text(330, y, item, 16, "text");
      if (i === 0) aboutCard += text(1030, y, "HEAD -> main", 12, "accent");
    });
    save(`about-${mode}`, 1280, 300, aboutCard, c);

    // STACK
    let stackCard = base(1280, 240, c);
    stackCard += text(35, 45, "02 / TECHNOLOGY STACK", 15, "accent", 700);
    stack.forEach((item, i) => {
      const x = 35 + (i % 8) * 153;
      const y = 75 + Math.floor(i / 8) * 75;
      stackCard += rect(x, y, 135, 58, c.border, 10);
      stackCard += `<rect class="square" x="${x + 9}" y="${y + 12}" width="10" height="10" rx="2" fill="var(--accent)" style="animation-delay:${i * .1}s"/>`;
      stackCard += text(x + 28, y + 35, item.toUpperCase(), 12, "text", 700);
    });
    save(`stack-${mode}`, 1280, 240, stackCard, c);

    // STATS
    let stats = base(630, 340, c);
    stats += text(25, 42, "03 / GITHUB STATS", 15, "accent", 700);

    const metrics = [
      ["COMMITS", data.commits],
      ["PULL REQUESTS", data.pullRequests],
      ["ISSUES", data.issues],
      ["STARS", data.stars],
      ["REPOSITORIES", data.repos]
    ];

    metrics.forEach(([label, value], i) => {
      const x = 25 + i * 119;
      const height = Math.max(8, Math.log10(Number(value) + 1) * 65);
      stats += rect(x, 260 - height, 75, height, c.squares[2], 5);
      stats += text(x, 285, value, 17, "text", 700);
      stats += text(x, 310, label, 9, "muted");
    });

    if (!hasRealData) stats += text(440, 325, "SAMPLE DATA", 10, "accent");
    save(`stats-${mode}`, 630, 340, stats, c);

    // LANGUAGES
    let lang = base(630, 340, c);
    lang += text(25, 42, "04 / LANGUAGES", 15, "accent", 700);

    const total = data.languages.reduce((s, l) => s + l.percentage, 0) || 1;
    let squareIndex = 0;

    for (const language of data.languages) {
      const count = Math.round(language.percentage / total * 100);
      for (let i = 0; i < count; i++) {
        const x = 25 + (squareIndex % 10) * 18;
        const y = 65 + Math.floor(squareIndex / 10) * 18;
        lang += rect(x, y, 13, 13, language.color || c.accent, 2);
        squareIndex++;
      }
    }

    let legendY = 75;
    data.languages.slice(0, 5).forEach(language => {
      lang += `<circle cx="245" cy="${legendY - 4}" r="5" fill="${language.color || c.accent}"/>`;
      lang += text(260, legendY, language.name, 12, "text");
      lang += text(560, legendY, `${language.percentage}%`, 12, "muted");
      legendY += 36;
    });

    if (!hasRealData) lang += text(430, 320, "SAMPLE DATA", 10, "accent");
    save(`languages-${mode}`, 630, 340, lang, c);

    // STREAK
    let streak = base(1280, 260, c);
    streak += text(35, 45, "05 / CONTRIBUTION STREAK", 15, "accent", 700);
    streak += text(35, 105, `${data.totalContributions}`, 42, "text", 800);
    streak += text(35, 130, "TOTAL CONTRIBUTIONS", 11, "muted");
    streak += text(380, 105, `${data.currentStreak} DAYS`, 32, "text", 700);
    streak += text(380, 130, "CURRENT STREAK", 11, "muted");
    streak += text(720, 105, `${data.longestStreak} DAYS`, 32, "text", 700);
    streak += text(720, 130, "LONGEST STREAK", 11, "muted");

    streak += squareGrid(35, 165, 65, 3, 12, 5, c, 9);
    if (!hasRealData) streak += text(1050, 235, "SAMPLE DATA", 10, "accent");
    save(`streak-${mode}`, 1280, 260, streak, c);

    // PROJECTS HEADING
    let projectTitle = base(1280, 100, c);
    projectTitle += text(35, 58, "06 / SELECTED PROJECTS", 20, "accent", 700);
    save(`projects-heading-${mode}`, 1280, 100, projectTitle, c);

    // FOUR PROJECT CARDS
    projects.slice(0, 4).forEach((project, i) => {
      let card = base(630, 210, c);
      card += text(25, 45, `PROJECT 0${i + 1}`, 12, "accent");
      card += text(25, 85, project.name, 23, "text", 700);
      card += text(25, 125, project.description, 12, "muted");
      card += text(25, 165, project.language || "Development", 12, "accent");
      card += text(25, 190, (project.tags || []).join("  /  "), 10, "muted");
      save(`project-${i + 1}-${mode}`, 630, 210, card, c);
    });

    // LINKS
    let social = base(1280, 115, c);
    social += text(30, 35, "07 / FIND ME ONLINE", 12, "accent");
    const socialItems = [
      ["GITHUB", links.github],
      ["LINKEDIN", links.linkedin],
      ["INSTAGRAM", links.instagram],
      ["EMAIL", links.email]
    ];

    socialItems.forEach(([label, url], i) => {
      const x = 30 + i * 305;
      social += rect(x, 50, 280, 48, c.border, 10);
      social += text(x + 18, 80, label, 14, "text", 700);
    });
    save(`links-${mode}`, 1280, 115, social, c);

    // FOOTER
    let footer = base(1280, 120, c);
    footer += text(30, 43, "$ git push origin main", 16, "text", 700);
    footer += squareGrid(30, 65, 75, 1, 9, 3, c, 5);
    footer += text(960, 88, "Everything up-to-date", 13, "accent");
    save(`footer-${mode}`, 1280, 120, footer, c);
  }

  // README
  const image = (name, width) =>
    `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <img src="profile/cards/${name}-light.svg" width="${width}" alt="${name.replaceAll("-", " ")} card">
</picture>`;

  let readme = `# ${github.name}\n\n`;
  readme += `${image("header", "100%")}\n\n`;
  readme += `${image("about", "100%")}\n\n`;
  readme += `${image("stack", "100%")}\n\n`;
  readme += `<table><tr><td width="50%">\n\n${image("stats", "100%")}\n\n</td><td width="50%">\n\n${image("languages", "100%")}\n\n</td></tr></table>\n\n`;
  readme += `${image("streak", "100%")}\n\n`;
  readme += `${image("projects-heading", "100%")}\n\n`;
  readme += `<table><tr>`;

  projects.slice(0, 4).forEach((project, i) => {
    if (i === 2) readme += `</tr><tr>`;
    readme += `<td width="50%">\n\n<a href="${esc(project.link || "#")}">${image(`project-${i + 1}`, "100%")}</a>\n\n</td>`;
  });

  readme += `</tr></table>\n\n`;
  readme += `${image("links", "100%")}\n\n`;
  readme += `${image("footer", "100%")}\n`;

  fs.writeFileSync(path.join(ROOT, "..", "README.md"), readme);

  console.log("All cards generated successfully!");
  console.log("README.md updated.");
}

render().catch(error => {
  console.error(error);
  process.exit(1);
});
