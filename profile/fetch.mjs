import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const OUTPUT_PATH = path.join(ROOT, 'profile', 'data', 'github.json');

const QUERY = `
query ($login: String!) {
  user(login: $login) {
    followers {
      totalCount
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      orderBy: { field: STARGAZERS, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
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
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
            color
          }
        }
      }
    }
  }
}
`;

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('No GITHUB_TOKEN found in environment. Skipping GitHub GraphQL fetch.');
    process.exit(0);
  }

  const configRaw = await fs.readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw);
  const username = config.username;

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`,
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { login: username },
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub GraphQL API error (${response.status}): ${text}`);
  }

  const json = await response.json();
  if (json.errors) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`User "${username}" not found in GitHub GraphQL response.`);
  }

  const repoNodes = user.repositories?.nodes ?? [];
  const stars = repoNodes.reduce((sum, repo) => sum + (repo.stargazerCount ?? 0), 0);

  const langMap = new Map();
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = langMap.get(name) ?? {
        name,
        color: edge.node.color || '#8b949e',
        size: 0,
      };
      prev.size += edge.size ?? 0;
      langMap.set(name, prev);
    }
  }

  const totalLangSize = Array.from(langMap.values()).reduce((s, l) => s + l.size, 0);
  const languages = Array.from(langMap.values())
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      ...l,
      percent: totalLangSize > 0 ? (l.size / totalLangSize) * 100 : 0,
    }));

  const contrib = user.contributionsCollection;
  const data = {
    fetchedAt: new Date().toISOString(),
    username,
    stats: {
      commits: (contrib?.totalCommitContributions ?? 0) + (contrib?.restrictedContributionsCount ?? 0),
      prs: contrib?.totalPullRequestContributions ?? 0,
      issues: contrib?.totalIssueContributions ?? 0,
      stars,
      repos: user.repositories?.totalCount ?? repoNodes.length,
      followers: user.followers?.totalCount ?? 0,
    },
    languages,
    calendar: contrib?.contributionCalendar ?? { totalContributions: 0, weeks: [] },
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for ${username} to ${path.relative(ROOT, OUTPUT_PATH)}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
