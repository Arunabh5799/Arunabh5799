
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const username = "Arunabh5799";
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("No GITHUB_TOKEN found. Using sample data for now.");
  process.exit(0);
}

async function graphql(query) {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query })
  });

  const result = await response.json();

  if (!response.ok || result.errors) {
    throw new Error(JSON.stringify(result.errors || result));
  }

  return result.data;
}

function calculateStreaks(days) {
  let longest = 0;
  let current = 0;
  let running = 0;

  for (const day of days) {
    if (day.count > 0) {
      running++;
      longest = Math.max(longest, running);
    } else {
      running = 0;
    }
  }

  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) {
      current++;
    } else if (
      i === days.length - 1 &&
      days[i].date === new Date().toISOString().slice(0, 10)
    ) {
      continue;
    } else {
      break;
    }
  }

  return { current, longest };
}

async function main() {
  console.log("Fetching GitHub data...");

  const now = new Date();
  const from = new Date(now.getFullYear(), 0, 1).toISOString();
  const to = now.toISOString();

  const query = `
    query {
      user(login: "${username}") {
        name
        login
        followers {
          totalCount
        }
        repositories(
          first: 100
          ownerAffiliations: OWNER
          privacy: PUBLIC
        ) {
          totalCount
          nodes {
            name
            url
            description
            stargazerCount
            primaryLanguage {
              name
              color
            }
            languages(first: 20, orderBy: {field: SIZE, direction: DESC}) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
        contributionsCollection(from: "${from}", to: "${to}") {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                color
              }
            }
          }
        }
      }
      prs: search(query: "is:pr author:${username}", type: ISSUE) {
        issueCount
      }
      issues: search(query: "is:issue author:${username}", type: ISSUE) {
        issueCount
      }
    }
  `;

  const data = await graphql(query);
  const user = data.user;
  const collection = user.contributionsCollection;

  const days = collection.contributionCalendar.weeks.flatMap(
    week => week.contributionDays.map(day => ({
      date: day.date,
      count: day.contributionCount,
      color: day.color
    }))
  );

  const streaks = calculateStreaks(days);

  const languageMap = {};

  for (const repo of user.repositories.nodes) {
    for (const edge of repo.languages.edges) {
      const name = edge.node.name;

      if (!languageMap[name]) {
        languageMap[name] = {
          name,
          color: edge.node.color,
          size: 0
        };
      }

      languageMap[name].size += edge.size;
    }
  }

  const totalLanguageSize = Object.values(languageMap)
    .reduce((sum, language) => sum + language.size, 0);

  const languages = Object.values(languageMap)
    .map(language => ({
      ...language,
      percentage: totalLanguageSize
        ? Number((language.size / totalLanguageSize * 100).toFixed(2))
        : 0
    }))
    .sort((a, b) => b.size - a.size);

  const repositories = user.repositories.nodes;

  const result = {
    fetchedAt: now.toISOString(),
    username: user.login,
    name: user.name,
    followers: user.followers.totalCount,
    commits: collection.totalCommitContributions,
    pullRequests: data.prs.issueCount,
    issues: data.issues.issueCount,
    stars: repositories.reduce(
      (sum, repo) => sum + repo.stargazerCount, 0
    ),
    repos: user.repositories.totalCount,
    totalContributions:
      collection.contributionCalendar.totalContributions,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    contributionDays: days,
    languages,
    repositories: repositories.map(repo => ({
      name: repo.name,
      url: repo.url,
      description: repo.description,
      stars: repo.stargazerCount,
      language: repo.primaryLanguage?.name || "Other",
      languageColor: repo.primaryLanguage?.color || "#888888"
    }))
  };

  const outputDir = path.join(__dirname, "data");
  fs.mkdirSync(outputDir, { recursive: true });

  fs.writeFileSync(
    path.join(outputDir, "github.json"),
    JSON.stringify(result, null, 2)
  );

  console.log("GitHub data saved successfully!");
  console.log(`Repositories: ${result.repos}`);
  console.log(`Stars: ${result.stars}`);
  console.log(`Contributions: ${result.totalContributions}`);
}

main().catch(error => {
  console.error("GitHub data fetch failed:", error.message);
  process.exitCode = 1;
});
