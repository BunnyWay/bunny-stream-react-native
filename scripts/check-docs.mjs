// Checks links in the Markdown files and llms.txt that Git tracks or does not ignore:
// - relative links and links to this repository's main branch point to files
//   that exist, and their heading anchors exist;
// - documents shipped in the npm package (README.md, CHANGELOG.md, llms.txt)
//   link to files outside the package with repository URLs, so the links also
//   work from node_modules.
// Other http(s), mailto and scheme links are not checked.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const REPOSITORY = 'https://github.com/BunnyWay/bunny-stream-react-native/';
const REPOSITORY_FILE = /^(?:blob|tree)\/main\/(.*)$/;
const SHIPPED_DOCUMENTS = new Set(['README.md', 'CHANGELOG.md', 'llms.txt']);
// npm always packs these, whatever the "files" field says.
const ALWAYS_PACKED = new Set(['README.md', 'LICENSE', 'package.json']);

const { files: packageFiles } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

function globToRegExp(pattern) {
  let source = '';
  for (let index = 0; index < pattern.length; index++) {
    const char = pattern[index];
    if (pattern.startsWith('**/', index)) {
      source += '(?:.*/)?';
      index += 2;
    } else if (char === '*') {
      source += '[^/]*';
    } else {
      source += char.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}$`);
}

/** Whether a pattern from package.json "files" matches the path or a folder that contains it. */
function matchesPattern(pattern, relative) {
  const regExp = globToRegExp(pattern.replace(/\/$/, ''));
  const segments = relative.split('/');
  return segments.some((_, index) => regExp.test(segments.slice(0, index + 1).join('/')));
}

export function isPacked(relative) {
  if (ALWAYS_PACKED.has(relative)) return true;
  let packed = false;
  for (const pattern of packageFiles) {
    if (pattern.startsWith('!')) {
      if (matchesPattern(pattern.slice(1), relative)) packed = false;
    } else if (matchesPattern(pattern, relative)) {
      packed = true;
    }
  }
  return packed;
}

function stripFences(text) {
  return text.replace(/^\s*```[\s\S]*?^\s*```/gm, '');
}

function stripCode(text) {
  return stripFences(text).replace(/`[^`\n]*`/g, '');
}

/** GitHub heading anchors, with -1, -2 suffixes for repeated headings, and HTML anchors. */
export function anchorsOf(text) {
  const anchors = new Set();
  const seen = new Map();
  // GitHub keeps the text of inline code in heading anchors (only the
  // backticks go, through the character filter below), so only fenced blocks
  // are skipped here.
  for (const line of stripFences(text).split('\n')) {
    const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (!heading) continue;
    const base = heading[1]
      .replace(/<[^>]+>/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_\- ]/gu, '')
      .replace(/ /g, '-');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }
  for (const [, id] of stripCode(text).matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) anchors.add(id);
  return anchors;
}

function linksOf(text) {
  const content = stripCode(text);
  return [
    ...[...content.matchAll(/\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g)].map((match) => match[1]),
    ...[...content.matchAll(/^\s*\[[^\]]+\]:\s*<?(\S+?)>?(?:\s+"[^"]*")?\s*$/gm)].map(
      (match) => match[1],
    ),
  ];
}

const anchorCache = new Map();
function hasAnchor(file, anchor) {
  if (!anchorCache.has(file)) anchorCache.set(file, anchorsOf(readFileSync(file, 'utf8')));
  return anchorCache.get(file).has(decodeURIComponent(anchor).toLowerCase());
}

function checkDocuments() {
  // Tracked files and new files that Git does not ignore, so a document is
  // checked before its first commit.
  const listed = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '*.md', 'llms.txt'],
    { cwd: root, encoding: 'utf8' },
  );
  const documents = [...new Set(listed.split('\n').filter(Boolean))]
    .filter((relative) => existsSync(path.join(root, relative)))
    // Symlinks such as CLAUDE.md -> AGENTS.md are checked through their target.
    .filter((relative) => !lstatSync(path.join(root, relative)).isSymbolicLink());

  const problems = [];
  for (const relative of documents) {
    const file = path.join(root, relative);
    const shipped = SHIPPED_DOCUMENTS.has(relative);
    for (const link of linksOf(readFileSync(file, 'utf8'))) {
      const repositoryLink = link.startsWith(REPOSITORY)
        ? REPOSITORY_FILE.exec(link.slice(REPOSITORY.length))
        : null;
      if (!repositoryLink && /^[a-z][a-z0-9+.-]*:/i.test(link)) continue;

      const [target, anchor] = (repositoryLink ? repositoryLink[1] : link).split('#');
      const resolved = target
        ? path.resolve(repositoryLink ? root : path.dirname(file), decodeURIComponent(target))
        : file;
      if (!existsSync(resolved)) {
        problems.push(`${relative}: missing target ${link}`);
        continue;
      }
      const resolvedRelative = path.relative(root, resolved).split(path.sep).join('/');
      if (shipped && target && !repositoryLink && !isPacked(resolvedRelative)) {
        const kind = lstatSync(resolved).isDirectory() ? 'tree' : 'blob';
        const suggestion = `${REPOSITORY}${kind}/main/${resolvedRelative}${anchor ? `#${anchor}` : ''}`;
        problems.push(`${relative}: ${link} is not in the npm package; link to ${suggestion}`);
      }
      if (anchor && resolved.endsWith('.md') && !hasAnchor(resolved, anchor)) {
        problems.push(`${relative}: missing anchor ${link}`);
      }
    }
  }
  return { documents, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { documents, problems } = checkDocuments();
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`Documentation check failed: ${problems.length} problem(s).`);
    process.exitCode = 1;
  } else {
    console.log(`Documentation OK: ${documents.length} files, links and anchors resolve.`);
  }
}
