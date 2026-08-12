import type { Elysia } from 'elysia';

// ─── Color Palette (ANSI) ───
const $ = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  magenta: '\x1b[35m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  white: '\x1b[37m',
};

// ─── Helpers ───
const fmtBytes = (b: number) => {
  if (!b) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(b) / Math.log(1024));
  return `${(b / 1024 ** i).toFixed(2)} ${u[i]}`;
};

const getMeta = (port: number, mode: string, app?: Elysia, startMs?: number) => {
  const mem = process.memoryUsage?.();
  const bunVer = (globalThis as any).Bun?.version ?? 'unknown';

  return {
    url: `http://localhost:${port}`,
    mode: mode || 'Development',
    runtime: `Bun v${bunVer}`,
    platform: `${process.platform} (${process.arch})`,
    memory: mem ? `${fmtBytes(mem.rss)}` : 'N/A',
    pid: String(process.pid),
    routes: app?.routes?.length ?? 0,
    readyIn: startMs ? `${startMs.toFixed(0)}ms` : undefined,
    started: new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZoneName: 'short',
    }),
  };
};

// ═══════════════════════════════════════════════════════
// 🎨 VARIASI 1: Dashboard Box (paling informatif)
// ═══════════════════════════════════════════════════════
export function logDashboard(app: Elysia, port: number, mode: string, startMs?: number) {
  const m = getMeta(port, mode, app, startMs);
  const w = 58; // box width

  const line = (icon: string, label: string, value: string, color: string) => {
    const left = `  ${icon}  ${$.bold}${label}${$.reset}`;
    const right = `${color}${value}${$.reset}`;
    const pad = w - left.length + 10; // +10 kompensasi ANSI codes
    return left + right.padStart(Math.max(pad, 0));
  };

  console.log(`
${$.cyan}┌────────────────────────────────────────────────────────┐${$.reset}
${$.cyan}│${$.reset}  ${$.bold}${$.white}🦊  ELYSIA BACKEND${$.reset}${' '.repeat(38)}${$.cyan}│${$.reset}
${$.cyan}│${$.reset}${' '.repeat(54)}${$.cyan}│${$.reset}
${$.cyan}│${$.reset}${line('🌐', 'Local    ', m.url, $.green)}      ${$.cyan}│${$.reset}
${$.cyan}│${$.reset}${line('🛠️ ', 'Mode     ', m.mode, $.yellow)}      ${$.cyan}│${$.reset}
${$.cyan}│${$.reset}${line('⚡', 'Runtime  ', m.runtime, $.magenta)}      ${$.cyan}│${$.reset}
${$.cyan}│${$.reset}${line('🖥️ ', 'Platform ', m.platform, $.blue)}      ${$.cyan}│${$.reset}
${$.cyan}│${$.reset}${line('🧠', 'Memory   ', m.memory, $.red)}      ${$.cyan}│${$.reset}
${$.cyan}│${$.reset}${line('📡', 'PID      ', m.pid, $.white)}      ${$.cyan}│${$.reset}
${$.cyan}│${$.reset}${line('🔀', 'Routes   ', `${m.routes} registered`, $.cyan)}      ${$.cyan}│${$.reset}
${$.cyan}│${$.reset}${line('🕐', 'Started  ', m.started, $.dim)}      ${$.cyan}│${$.reset}
${m.readyIn ? `${$.cyan}│${$.reset}${line('⏱️ ', 'Ready In ', m.readyIn, $.green)}      ${$.cyan}│${$.reset}` : ''}
${$.cyan}└────────────────────────────────────────────────────────┘${$.reset}
  ${$.dim}✨  Server is ready to accept connections${$.reset}
`);
}

// ═══════════════════════════════════════════════════════
// 🎨 VARIASI 2: Modern Tree (clean & readable)
// ═══════════════════════════════════════════════════════
export function logTree(app: Elysia, port: number, mode: string, startMs?: number) {
  const m = getMeta(port, mode, app, startMs);
// ${$.underline}
  console.log(`
  ${$.bold}${$.cyan}🦊  Elysia Backend${$.reset} :
  ${$.dim}│${$.reset}
  ${$.dim}├─${$.reset} App${$.reset} ${$.reset} ${$.reset} ${$.reset} ${$.reset} :${$.reset}  ${process.env.npm_package_name}
  ${$.dim}├─${$.reset} Version${$.reset} :${$.reset}  ${process.env.npm_package_version}
  ${$.dim}│${$.reset}
  ${$.dim}├─${$.reset}  ${$.green}🌐  Local${$.reset}     ${m.url}${$.reset}
  ${$.dim}├─${$.reset}  ${$.yellow}🛠️   Mode${$.reset}      ${m.mode}
  ${$.dim}├─${$.reset}  ${$.magenta}⚡  Runtime${$.reset}   ${m.runtime}
  ${$.dim}├─${$.reset}  ${$.magenta}⚡  Backend${$.reset}   Elysia v
  ${$.dim}├─${$.reset}  ${$.blue}🖥️   Platform${$.reset}  ${m.platform}
  ${$.dim}├─${$.reset}  ${$.red}🧠  Memory${$.reset}    ${m.memory}
  ${$.dim}├─${$.reset}  ${$.white}📡  PID${$.reset}       ${m.pid}
  ${$.dim}├─${$.reset}  ${$.cyan}🔀  Routes${$.reset}    ${m.routes} registered
  ${$.dim}└─${$.reset}  ${$.dim}🕐  Started${$.reset}   ${m.started}${m.readyIn ? ` • ${$.green}${m.readyIn}${$.reset}` : ''}
`);
}

// ═══════════════════════════════════════════════════════
// 🎨 VARIASI 3: Compact Badge (minimal tapi lengkap)
// ═══════════════════════════════════════════════════════
export function logBadge(app: Elysia, port: number, mode: string, startMs?: number) {
  const m = getMeta(port, mode, app, startMs);

  const badge = (bg: string, fg: string, text: string) =>
    `${bg}${$.bold} ${text} ${$.reset}`;

  console.log(`
  ${$.cyan}${$.bold}🦊  Elysia${$.reset}  ${badge('\x1b[42m', '\x1b[30m', 'READY')}  ${$.green}${m.url}${$.reset}  ${$.dim}|${$.reset}  ${$.yellow}${m.mode}${$.reset}  ${$.dim}|${$.reset}  ${m.runtime}  ${$.dim}|${$.reset}  🧠 ${m.memory}  ${$.dim}|${$.reset}  📡 PID ${m.pid}  ${$.dim}|${$.reset}  🔀 ${m.routes} routes${m.readyIn ? `  ${$.dim}|${$.reset}  ⏱️ ${m.readyIn}` : ''}
`);
}