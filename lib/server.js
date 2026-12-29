#!/usr/bin/env node
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// src/utils.js
var require_utils = __commonJS({
  "src/utils.js"(exports2, module2) {
    var { exec } = require("child_process");
    var path2 = require("path");
    var { promisify } = require("util");
    var execAsync = promisify(exec);
    var pkg = require(path2.join(__dirname, "..", "package.json"));
    function getVersion2() {
      return pkg.version;
    }
    async function runCmd(cmd, options = {}) {
      const systemPath = "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin";
      const envPath = process.env.PATH || "";
      const opts = {
        encoding: "utf8",
        timeout: 1e4,
        env: {
          ...process.env,
          PATH: envPath.includes("/usr/sbin") ? envPath : `${systemPath}:${envPath}`
        },
        ...options
      };
      try {
        const { stdout } = await execAsync(cmd, opts);
        return stdout.trim();
      } catch (e) {
        if (options.fallback !== void 0) return options.fallback;
        throw e;
      }
    }
    function formatBytes(bytes) {
      if (bytes >= 1099511627776) return (bytes / 1099511627776).toFixed(1) + " TB";
      if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(1) + " GB";
      if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + " MB";
      if (bytes >= 1024) return (bytes / 1024).toFixed(1) + " KB";
      return bytes + " B";
    }
    function formatTimeAgo(date) {
      const now = /* @__PURE__ */ new Date();
      const diffMs = now - date;
      const diffMins = Math.round(diffMs / 6e4);
      if (diffMins < 1) return "just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffMins < 1440) return `${Math.round(diffMins / 60)}h ago`;
      return `${Math.round(diffMins / 1440)}d ago`;
    }
    function formatNumber(n) {
      return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function formatTokens(n) {
      if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
      if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
      return n.toString();
    }
    module2.exports = {
      getVersion: getVersion2,
      runCmd,
      formatBytes,
      formatTimeAgo,
      formatNumber,
      formatTokens
    };
  }
});

// src/config.js
var require_config = __commonJS({
  "src/config.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    var os = require("os");
    var HOME = os.homedir();
    function getOpenClawDir2(profile = null) {
      const effectiveProfile = profile || process.env.OPENCLAW_PROFILE || "";
      return effectiveProfile ? path2.join(HOME, `.openclaw-${effectiveProfile}`) : path2.join(HOME, ".openclaw");
    }
    function detectWorkspace() {
      const profile = process.env.OPENCLAW_PROFILE || "";
      const openclawDir = getOpenClawDir2();
      const defaultWorkspace = path2.join(openclawDir, "workspace");
      const profileCandidates = profile ? [
        // Profile-specific workspace in home (e.g., ~/.openclaw-<profile>-workspace)
        path2.join(HOME, `.openclaw-${profile}-workspace`),
        path2.join(HOME, `.${profile}-workspace`)
      ] : [];
      const candidates = [
        // Environment variable (highest priority)
        process.env.OPENCLAW_WORKSPACE,
        // OpenClaw's default workspace location
        process.env.OPENCLAW_HOME,
        // Gateway config workspace (check early - this is where OpenClaw actually runs)
        getWorkspaceFromGatewayConfig(),
        // Profile-specific paths (if profile is set)
        ...profileCandidates,
        // Standard OpenClaw workspace location (profile-aware: ~/.openclaw/workspace or ~/.openclaw-<profile>/workspace)
        defaultWorkspace,
        // Common custom workspace names
        path2.join(HOME, "openclaw-workspace"),
        path2.join(HOME, ".openclaw-workspace"),
        // Legacy/custom names
        path2.join(HOME, "molty"),
        path2.join(HOME, "clawd"),
        path2.join(HOME, "moltbot")
      ].filter(Boolean);
      const foundWorkspace = candidates.find((candidate) => {
        if (!candidate || !fs2.existsSync(candidate)) {
          return false;
        }
        const hasMemory = fs2.existsSync(path2.join(candidate, "memory"));
        const hasState = fs2.existsSync(path2.join(candidate, "state"));
        const hasConfig = fs2.existsSync(path2.join(candidate, ".openclaw"));
        return hasMemory || hasState || hasConfig;
      });
      return foundWorkspace || defaultWorkspace;
    }
    function getWorkspaceFromGatewayConfig() {
      const openclawDir = getOpenClawDir2();
      const configPaths = [
        path2.join(openclawDir, "config.yaml"),
        path2.join(openclawDir, "config.json"),
        path2.join(openclawDir, "openclaw.json"),
        path2.join(openclawDir, "clawdbot.json"),
        // Fallback to standard XDG location
        path2.join(HOME, ".config", "openclaw", "config.yaml")
      ];
      for (const configPath of configPaths) {
        try {
          if (fs2.existsSync(configPath)) {
            const content = fs2.readFileSync(configPath, "utf8");
            const match = content.match(/workspace[:\s]+["']?([^"'\n]+)/i) || content.match(/workdir[:\s]+["']?([^"'\n]+)/i);
            if (match && match[1]) {
              const workspace = match[1].trim().replace(/^~/, HOME);
              if (fs2.existsSync(workspace)) {
                return workspace;
              }
            }
          }
        } catch (e) {
        }
      }
      return null;
    }
    function deepMerge(base, override) {
      const result = { ...base };
      for (const key of Object.keys(override)) {
        if (override[key] && typeof override[key] === "object" && !Array.isArray(override[key]) && base[key] && typeof base[key] === "object") {
          result[key] = deepMerge(base[key], override[key]);
        } else if (override[key] !== null && override[key] !== void 0) {
          result[key] = override[key];
        }
      }
      return result;
    }
    function loadConfigFile() {
      const basePath = path2.join(__dirname, "..", "config", "dashboard.json");
      const localPath = path2.join(__dirname, "..", "config", "dashboard.local.json");
      let config = {};
      try {
        if (fs2.existsSync(basePath)) {
          const content = fs2.readFileSync(basePath, "utf8");
          config = JSON.parse(content);
        }
      } catch (e) {
        console.warn(`[Config] Failed to load ${basePath}:`, e.message);
      }
      try {
        if (fs2.existsSync(localPath)) {
          const content = fs2.readFileSync(localPath, "utf8");
          const localConfig = JSON.parse(content);
          config = deepMerge(config, localConfig);
          console.log(`[Config] Loaded local overrides from ${localPath}`);
        }
      } catch (e) {
        console.warn(`[Config] Failed to load ${localPath}:`, e.message);
      }
      return config;
    }
    function expandPath(p) {
      if (!p) return p;
      return p.replace(/^~/, HOME).replace(/\$HOME/g, HOME).replace(/\$\{HOME\}/g, HOME);
    }
    function loadConfig() {
      const fileConfig = loadConfigFile();
      const workspace = process.env.OPENCLAW_WORKSPACE || expandPath(fileConfig.paths?.workspace) || detectWorkspace();
      const config = {
        // Server settings
        server: {
          port: parseInt(process.env.PORT || fileConfig.server?.port || "3333", 10),
          host: process.env.HOST || fileConfig.server?.host || "localhost"
        },
        // Paths - all relative to workspace unless absolute
        paths: {
          workspace,
          memory: expandPath(process.env.OPENCLAW_MEMORY_DIR || fileConfig.paths?.memory) || path2.join(workspace, "memory"),
          state: expandPath(process.env.OPENCLAW_STATE_DIR || fileConfig.paths?.state) || path2.join(workspace, "state"),
          cerebro: expandPath(process.env.OPENCLAW_CEREBRO_DIR || fileConfig.paths?.cerebro) || path2.join(workspace, "cerebro"),
          skills: expandPath(process.env.OPENCLAW_SKILLS_DIR || fileConfig.paths?.skills) || path2.join(workspace, "skills"),
          jobs: expandPath(process.env.OPENCLAW_JOBS_DIR || fileConfig.paths?.jobs) || path2.join(workspace, "jobs"),
          logs: expandPath(process.env.OPENCLAW_LOGS_DIR || fileConfig.paths?.logs) || path2.join(HOME, ".openclaw-command-center", "logs")
        },
        // Auth settings
        auth: {
          mode: process.env.DASHBOARD_AUTH_MODE || fileConfig.auth?.mode || "none",
          token: process.env.DASHBOARD_TOKEN || fileConfig.auth?.token,
          allowedUsers: (process.env.DASHBOARD_ALLOWED_USERS || fileConfig.auth?.allowedUsers?.join(",") || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
          allowedIPs: (process.env.DASHBOARD_ALLOWED_IPS || fileConfig.auth?.allowedIPs?.join(",") || "127.0.0.1,::1").split(",").map((s) => s.trim()),
          publicPaths: fileConfig.auth?.publicPaths || ["/api/health", "/api/whoami", "/favicon.ico"]
        },
        // Branding
        branding: {
          name: fileConfig.branding?.name || "OpenClaw Command Center",
          theme: fileConfig.branding?.theme || "default"
        },
        // Integrations
        integrations: {
          linear: {
            enabled: !!(process.env.LINEAR_API_KEY || fileConfig.integrations?.linear?.apiKey),
            apiKey: process.env.LINEAR_API_KEY || fileConfig.integrations?.linear?.apiKey,
            teamId: process.env.LINEAR_TEAM_ID || fileConfig.integrations?.linear?.teamId
          }
        },
        // Billing - for cost savings calculation
        billing: {
          claudePlanCost: parseFloat(
            process.env.CLAUDE_PLAN_COST || fileConfig.billing?.claudePlanCost || "200"
          ),
          claudePlanName: process.env.CLAUDE_PLAN_NAME || fileConfig.billing?.claudePlanName || "Claude Code Max"
        }
      };
      return config;
    }
    var CONFIG2 = loadConfig();
    console.log("[Config] Workspace:", CONFIG2.paths.workspace);
    console.log("[Config] Auth mode:", CONFIG2.auth.mode);
    module2.exports = { CONFIG: CONFIG2, loadConfig, detectWorkspace, expandPath, getOpenClawDir: getOpenClawDir2 };
  }
});

// src/jobs.js
var require_jobs = __commonJS({
  "src/jobs.js"(exports2, module2) {
    var path2 = require("path");
    var { CONFIG: CONFIG2 } = require_config();
    var JOBS_DIR = CONFIG2.paths.jobs;
    var JOBS_STATE_DIR = path2.join(CONFIG2.paths.state, "jobs");
    var apiInstance = null;
    var forceApiUnavailable = false;
    async function getAPI() {
      if (forceApiUnavailable) return null;
      if (apiInstance) return apiInstance;
      try {
        const { createJobsAPI } = await import(path2.join(JOBS_DIR, "lib/api.js"));
        apiInstance = createJobsAPI({
          definitionsDir: path2.join(JOBS_DIR, "definitions"),
          stateDir: JOBS_STATE_DIR
        });
        return apiInstance;
      } catch (e) {
        console.error("Failed to load jobs API:", e.message);
        return null;
      }
    }
    function _resetForTesting(options = {}) {
      apiInstance = null;
      forceApiUnavailable = options.forceUnavailable || false;
    }
    function formatRelativeTime(isoString) {
      if (!isoString) return null;
      const date = new Date(isoString);
      const now = /* @__PURE__ */ new Date();
      const diffMs = now - date;
      const diffMins = Math.round(diffMs / 6e4);
      if (diffMins < 0) {
        const futureMins = Math.abs(diffMins);
        if (futureMins < 60) return `in ${futureMins}m`;
        if (futureMins < 1440) return `in ${Math.round(futureMins / 60)}h`;
        return `in ${Math.round(futureMins / 1440)}d`;
      }
      if (diffMins < 1) return "just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffMins < 1440) return `${Math.round(diffMins / 60)}h ago`;
      return `${Math.round(diffMins / 1440)}d ago`;
    }
    async function handleJobsRequest2(req, res, pathname, query, method) {
      const api = await getAPI();
      if (!api) {
        const listing = pathname === "/api/jobs" && method === "GET";
        res.writeHead(listing ? 200 : 503, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            status: "unavailable",
            jobs: null,
            error: "AI Jobs provider is not configured or could not be loaded"
          })
        );
        return;
      }
      try {
        if (pathname === "/api/jobs/scheduler/status" && method === "GET") {
          const status = await api.getSchedulerStatus();
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(status, null, 2));
          return;
        }
        if (pathname === "/api/jobs/stats" && method === "GET") {
          const stats = await api.getAggregateStats();
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(stats, null, 2));
          return;
        }
        if (pathname === "/api/jobs/cache/clear" && method === "POST") {
          api.clearCache();
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true, message: "Cache cleared" }));
          return;
        }
        if (pathname === "/api/jobs" && method === "GET") {
          const jobs = await api.listJobs();
          const enhanced = jobs.map((job) => ({
            ...job,
            lastRunRelative: formatRelativeTime(job.lastRun),
            nextRunRelative: formatRelativeTime(job.nextRun)
          }));
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ jobs: enhanced, timestamp: Date.now() }, null, 2));
          return;
        }
        const jobMatch = pathname.match(/^\/api\/jobs\/([^/]+)$/);
        if (jobMatch && method === "GET") {
          const jobId = decodeURIComponent(jobMatch[1]);
          const job = await api.getJob(jobId);
          if (!job) {
            res.writeHead(404, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Job not found" }));
            return;
          }
          job.lastRunRelative = formatRelativeTime(job.lastRun);
          job.nextRunRelative = formatRelativeTime(job.nextRun);
          if (job.recentRuns) {
            job.recentRuns = job.recentRuns.map((run) => ({
              ...run,
              startedAtRelative: formatRelativeTime(run.startedAt),
              completedAtRelative: formatRelativeTime(run.completedAt)
            }));
          }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(job, null, 2));
          return;
        }
        const historyMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/history$/);
        if (historyMatch && method === "GET") {
          const jobId = decodeURIComponent(historyMatch[1]);
          const limit = parseInt(query.get("limit") || "50", 10);
          const runs = await api.getJobHistory(jobId, limit);
          const enhanced = runs.map((run) => ({
            ...run,
            startedAtRelative: formatRelativeTime(run.startedAt),
            completedAtRelative: formatRelativeTime(run.completedAt)
          }));
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ runs: enhanced, timestamp: Date.now() }, null, 2));
          return;
        }
        const runMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/run$/);
        if (runMatch && method === "POST") {
          const jobId = decodeURIComponent(runMatch[1]);
          const result = await api.runJob(jobId);
          res.writeHead(result.success ? 200 : 400, { "Content-Type": "application/json" });
          res.end(JSON.stringify(result, null, 2));
          return;
        }
        const pauseMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/pause$/);
        if (pauseMatch && method === "POST") {
          const jobId = decodeURIComponent(pauseMatch[1]);
          let body = "";
          await new Promise((resolve) => {
            req.on("data", (chunk) => body += chunk);
            req.on("end", resolve);
          });
          let reason = null;
          try {
            const parsed = JSON.parse(body || "{}");
            reason = parsed.reason;
          } catch (_e) {
          }
          const result = await api.pauseJob(jobId, {
            by: req.authUser?.login || "dashboard",
            reason
          });
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(result, null, 2));
          return;
        }
        const resumeMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/resume$/);
        if (resumeMatch && method === "POST") {
          const jobId = decodeURIComponent(resumeMatch[1]);
          const result = await api.resumeJob(jobId);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(result, null, 2));
          return;
        }
        const skipMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/skip$/);
        if (skipMatch && method === "POST") {
          const jobId = decodeURIComponent(skipMatch[1]);
          const result = await api.skipJob(jobId);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(result, null, 2));
          return;
        }
        const killMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/kill$/);
        if (killMatch && method === "POST") {
          const jobId = decodeURIComponent(killMatch[1]);
          const result = await api.killJob(jobId);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(result, null, 2));
          return;
        }
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Not found" }));
      } catch (e) {
        console.error("Jobs API error:", e);
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: e.message }));
      }
    }
    function isJobsRoute2(pathname) {
      return pathname.startsWith("/api/jobs");
    }
    module2.exports = { handleJobsRequest: handleJobsRequest2, isJobsRoute: isJobsRoute2, _resetForTesting };
  }
});

// src/openclaw.js
var require_openclaw = __commonJS({
  "src/openclaw.js"(exports2, module2) {
    var { execFileSync, execFile } = require("child_process");
    var { promisify } = require("util");
    var execFileAsync = promisify(execFile);
    var SESSION_LIST_COMMAND = "sessions --agent main --limit all";
    var CLI_MAX_BUFFER = 16 * 1024 * 1024;
    function getSafeEnv() {
      return {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        USER: process.env.USER,
        SHELL: process.env.SHELL,
        LANG: process.env.LANG,
        NO_COLOR: "1",
        TERM: "dumb",
        OPENCLAW_PROFILE: process.env.OPENCLAW_PROFILE || "",
        OPENCLAW_WORKSPACE: process.env.OPENCLAW_WORKSPACE || "",
        OPENCLAW_HOME: process.env.OPENCLAW_HOME || ""
      };
    }
    function buildArgs(args2) {
      const profile = process.env.OPENCLAW_PROFILE || "";
      const profileArgs = profile ? ["--profile", profile] : [];
      if (Array.isArray(args2)) return [...profileArgs, ...args2];
      const cleanArgs = args2.replace(/\s*2>&1\s*/g, " ").replace(/\s*2>\/dev\/null\s*/g, " ").trim();
      return [...profileArgs, ...cleanArgs.split(/\s+/).filter(Boolean)];
    }
    function runOpenClaw2(args2) {
      try {
        const result = execFileSync("openclaw", buildArgs(args2), {
          encoding: "utf8",
          timeout: 3e3,
          maxBuffer: CLI_MAX_BUFFER,
          env: getSafeEnv(),
          stdio: ["pipe", "pipe", "pipe"]
        });
        return result;
      } catch (e) {
        return null;
      }
    }
    async function runOpenClawAsync2(args2, { timeout = 2e4 } = {}) {
      try {
        const { stdout } = await execFileAsync("openclaw", buildArgs(args2), {
          encoding: "utf8",
          timeout,
          maxBuffer: CLI_MAX_BUFFER,
          env: getSafeEnv()
        });
        return stdout;
      } catch (e) {
        console.error("[OpenClaw Async] Error:", e.message);
        return null;
      }
    }
    function extractJSON2(output) {
      if (!output) return null;
      const jsonStart = output.search(/[[{]/);
      if (jsonStart === -1) return null;
      return output.slice(jsonStart);
    }
    module2.exports = {
      runOpenClaw: runOpenClaw2,
      runOpenClawAsync: runOpenClawAsync2,
      extractJSON: extractJSON2,
      getSafeEnv,
      SESSION_LIST_COMMAND
    };
  }
});

// src/vitals.js
var require_vitals = __commonJS({
  "src/vitals.js"(exports2, module2) {
    var { runCmd, formatBytes } = require_utils();
    var cachedVitals = null;
    var lastVitalsUpdate = 0;
    var VITALS_CACHE_TTL = 3e4;
    var vitalsRefreshing = false;
    async function refreshVitalsAsync() {
      if (vitalsRefreshing) return;
      vitalsRefreshing = true;
      const vitals = {
        hostname: "",
        uptime: "",
        disk: { used: 0, free: 0, total: 0, percent: 0, kbPerTransfer: 0, iops: 0, throughputMBps: 0 },
        cpu: { loadAvg: [0, 0, 0], cores: 0, usage: 0 },
        memory: { used: 0, free: 0, total: 0, percent: 0, pressure: "normal" },
        temperature: null
      };
      const isLinux = process.platform === "linux";
      const isMacOS = process.platform === "darwin";
      try {
        const coresCmd = isLinux ? "nproc" : "sysctl -n hw.ncpu";
        const memCmd = isLinux ? "cat /proc/meminfo | grep MemTotal | awk '{print $2}'" : "sysctl -n hw.memsize";
        const topCmd = isLinux ? "top -bn1 | head -3 | grep -E '^%?Cpu|^  ?CPU' || echo ''" : 'top -l 1 -n 0 2>/dev/null | grep "CPU usage" || echo ""';
        const mpstatCmd = isLinux ? "(command -v mpstat >/dev/null 2>&1 && mpstat 1 1 | tail -1 | sed 's/^Average: *//') || echo ''" : "";
        const [hostname, uptimeRaw, coresRaw, memTotalRaw, memInfoRaw, dfRaw, topOutput, mpstatOutput] = await Promise.all([
          runCmd("hostname", { fallback: "unknown" }),
          runCmd("uptime", { fallback: "" }),
          runCmd(coresCmd, { fallback: "1" }),
          runCmd(memCmd, { fallback: "0" }),
          isLinux ? runCmd("cat /proc/meminfo", { fallback: "" }) : runCmd("vm_stat", { fallback: "" }),
          runCmd("df -k ~ | tail -1", { fallback: "" }),
          runCmd(topCmd, { fallback: "" }),
          isLinux ? runCmd(mpstatCmd, { fallback: "" }) : Promise.resolve("")
        ]);
        vitals.hostname = hostname;
        const uptimeMatch = uptimeRaw.match(/up\s+([^,]+)/);
        if (uptimeMatch) vitals.uptime = uptimeMatch[1].trim();
        const loadMatch = uptimeRaw.match(/load averages?:\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
        if (loadMatch)
          vitals.cpu.loadAvg = [
            parseFloat(loadMatch[1]),
            parseFloat(loadMatch[2]),
            parseFloat(loadMatch[3])
          ];
        vitals.cpu.cores = parseInt(coresRaw, 10) || 1;
        vitals.cpu.usage = Math.min(100, Math.round(vitals.cpu.loadAvg[0] / vitals.cpu.cores * 100));
        if (isLinux) {
          if (mpstatOutput) {
            const parts = mpstatOutput.trim().split(/\s+/);
            const user = parts.length > 1 ? parseFloat(parts[1]) : NaN;
            const sys = parts.length > 3 ? parseFloat(parts[3]) : NaN;
            const idle = parts.length ? parseFloat(parts[parts.length - 1]) : NaN;
            if (!Number.isNaN(user)) vitals.cpu.userPercent = user;
            if (!Number.isNaN(sys)) vitals.cpu.sysPercent = sys;
            if (!Number.isNaN(idle)) {
              vitals.cpu.idlePercent = idle;
              vitals.cpu.usage = Math.max(0, Math.min(100, Math.round(100 - idle)));
            }
          }
          if (topOutput && (vitals.cpu.idlePercent === null || vitals.cpu.idlePercent === void 0)) {
            const userMatch = topOutput.match(/([\d.]+)\s*us/);
            const sysMatch = topOutput.match(/([\d.]+)\s*sy/);
            const idleMatch = topOutput.match(/([\d.]+)\s*id/);
            vitals.cpu.userPercent = userMatch ? parseFloat(userMatch[1]) : null;
            vitals.cpu.sysPercent = sysMatch ? parseFloat(sysMatch[1]) : null;
            vitals.cpu.idlePercent = idleMatch ? parseFloat(idleMatch[1]) : null;
            if (vitals.cpu.userPercent !== null && vitals.cpu.sysPercent !== null) {
              vitals.cpu.usage = Math.round(vitals.cpu.userPercent + vitals.cpu.sysPercent);
            }
          }
        } else if (topOutput) {
          const userMatch = topOutput.match(/([\d.]+)%\s*user/);
          const sysMatch = topOutput.match(/([\d.]+)%\s*sys/);
          const idleMatch = topOutput.match(/([\d.]+)%\s*idle/);
          vitals.cpu.userPercent = userMatch ? parseFloat(userMatch[1]) : null;
          vitals.cpu.sysPercent = sysMatch ? parseFloat(sysMatch[1]) : null;
          vitals.cpu.idlePercent = idleMatch ? parseFloat(idleMatch[1]) : null;
          if (vitals.cpu.userPercent !== null && vitals.cpu.sysPercent !== null) {
            vitals.cpu.usage = Math.round(vitals.cpu.userPercent + vitals.cpu.sysPercent);
          }
        }
        const dfParts = dfRaw.split(/\s+/);
        if (dfParts.length >= 4) {
          vitals.disk.total = parseInt(dfParts[1], 10) * 1024;
          vitals.disk.used = parseInt(dfParts[2], 10) * 1024;
          vitals.disk.free = parseInt(dfParts[3], 10) * 1024;
          vitals.disk.percent = Math.round(parseInt(dfParts[2], 10) / parseInt(dfParts[1], 10) * 100);
        }
        if (isLinux) {
          const memTotalKB = parseInt(memTotalRaw, 10) || 0;
          const memAvailableMatch = memInfoRaw.match(/MemAvailable:\s+(\d+)/);
          const memFreeMatch = memInfoRaw.match(/MemFree:\s+(\d+)/);
          vitals.memory.total = memTotalKB * 1024;
          const memAvailable = parseInt(memAvailableMatch?.[1] || memFreeMatch?.[1] || 0, 10) * 1024;
          vitals.memory.used = vitals.memory.total - memAvailable;
          vitals.memory.free = memAvailable;
          vitals.memory.percent = vitals.memory.total > 0 ? Math.round(vitals.memory.used / vitals.memory.total * 100) : 0;
        } else {
          const pageSizeMatch = memInfoRaw.match(/page size of (\d+) bytes/);
          const pageSize = pageSizeMatch ? parseInt(pageSizeMatch[1], 10) : 4096;
          const activePages = parseInt((memInfoRaw.match(/Pages active:\s+(\d+)/) || [])[1] || 0, 10);
          const wiredPages = parseInt(
            (memInfoRaw.match(/Pages wired down:\s+(\d+)/) || [])[1] || 0,
            10
          );
          const compressedPages = parseInt(
            (memInfoRaw.match(/Pages occupied by compressor:\s+(\d+)/) || [])[1] || 0,
            10
          );
          vitals.memory.total = parseInt(memTotalRaw, 10) || 0;
          vitals.memory.used = (activePages + wiredPages + compressedPages) * pageSize;
          vitals.memory.free = vitals.memory.total - vitals.memory.used;
          vitals.memory.percent = vitals.memory.total > 0 ? Math.round(vitals.memory.used / vitals.memory.total * 100) : 0;
        }
        vitals.memory.pressure = vitals.memory.percent > 90 ? "critical" : vitals.memory.percent > 75 ? "warning" : "normal";
        const timeoutPrefix = isLinux ? "timeout 5" : "$(command -v gtimeout >/dev/null 2>&1 && echo gtimeout 5)";
        const iostatArgs = isLinux ? "-d -o JSON 1 2" : "-d -c 2 2";
        const iostatCmd = `${timeoutPrefix} iostat ${iostatArgs} 2>/dev/null || echo ''`;
        const [perfCores, effCores, chip, iostatRaw] = await Promise.all([
          isMacOS ? runCmd("sysctl -n hw.perflevel0.logicalcpu 2>/dev/null || echo 0", { fallback: "0" }) : Promise.resolve("0"),
          isMacOS ? runCmd("sysctl -n hw.perflevel1.logicalcpu 2>/dev/null || echo 0", { fallback: "0" }) : Promise.resolve("0"),
          isMacOS ? runCmd(
            'system_profiler SPHardwareDataType 2>/dev/null | grep "Chip:" | cut -d: -f2 || echo ""',
            { fallback: "" }
          ) : Promise.resolve(""),
          runCmd(iostatCmd, { fallback: "", timeout: 5e3 })
        ]);
        if (isLinux) {
          const cpuBrand = await runCmd(
            "cat /proc/cpuinfo | grep 'model name' | head -1 | cut -d: -f2",
            { fallback: "" }
          );
          if (cpuBrand) vitals.cpu.brand = cpuBrand.trim();
        }
        vitals.cpu.pCores = parseInt(perfCores, 10) || null;
        vitals.cpu.eCores = parseInt(effCores, 10) || null;
        if (chip) vitals.cpu.chip = chip;
        if (isLinux) {
          try {
            const iostatJson = JSON.parse(iostatRaw);
            const samples = iostatJson.sysstat.hosts[0].statistics;
            const disks = samples[samples.length - 1].disk;
            const disk = disks.filter((d) => !d.disk_device.startsWith("loop")).sort((a, b) => b.tps - a.tps)[0];
            if (disk) {
              const kbReadPerSec = disk["kB_read/s"] || 0;
              const kbWrtnPerSec = disk["kB_wrtn/s"] || 0;
              vitals.disk.iops = disk.tps || 0;
              vitals.disk.throughputMBps = (kbReadPerSec + kbWrtnPerSec) / 1024;
              vitals.disk.kbPerTransfer = disk.tps > 0 ? (kbReadPerSec + kbWrtnPerSec) / disk.tps : 0;
            }
          } catch {
          }
        } else {
          const iostatLines = iostatRaw.split("\n").filter((l) => l.trim());
          const lastLine = iostatLines.length > 0 ? iostatLines[iostatLines.length - 1] : "";
          const iostatParts = lastLine.split(/\s+/).filter(Boolean);
          if (iostatParts.length >= 3) {
            vitals.disk.kbPerTransfer = parseFloat(iostatParts[0]) || 0;
            vitals.disk.iops = parseFloat(iostatParts[1]) || 0;
            vitals.disk.throughputMBps = parseFloat(iostatParts[2]) || 0;
          }
        }
        vitals.temperature = null;
        vitals.temperatureNote = null;
        const isAppleSilicon = vitals.cpu.chip && /apple/i.test(vitals.cpu.chip);
        if (isAppleSilicon) {
          vitals.temperatureNote = "Apple Silicon (requires elevated access)";
          try {
            const pmOutput = await runCmd(
              'sudo -n powermetrics --samplers smc -i 1 -n 1 2>/dev/null | grep -i "die temp" | head -1',
              { fallback: "", timeout: 5e3 }
            );
            const tempMatch = pmOutput.match(/([\d.]+)/);
            if (tempMatch) {
              vitals.temperature = parseFloat(tempMatch[1]);
              vitals.temperatureNote = null;
            }
          } catch (e) {
          }
        } else if (isMacOS) {
          const home = require("os").homedir();
          try {
            const temp = await runCmd(
              `osx-cpu-temp 2>/dev/null || ${home}/bin/osx-cpu-temp 2>/dev/null`,
              { fallback: "" }
            );
            if (temp && temp.includes("\xB0")) {
              const tempMatch = temp.match(/([\d.]+)/);
              if (tempMatch && parseFloat(tempMatch[1]) > 0) {
                vitals.temperature = parseFloat(tempMatch[1]);
              }
            }
          } catch (e) {
          }
          if (!vitals.temperature) {
            try {
              const ioregRaw = await runCmd(
                "ioreg -r -n AppleSmartBattery 2>/dev/null | grep Temperature",
                { fallback: "" }
              );
              const tempMatch = ioregRaw.match(/"Temperature"\s*=\s*(\d+)/);
              if (tempMatch) {
                vitals.temperature = Math.round(parseInt(tempMatch[1], 10) / 100);
              }
            } catch (e) {
            }
          }
        } else if (isLinux) {
          try {
            const temp = await runCmd("cat /sys/class/thermal/thermal_zone0/temp 2>/dev/null", {
              fallback: ""
            });
            if (temp) {
              vitals.temperature = Math.round(parseInt(temp, 10) / 1e3);
            }
          } catch (e) {
          }
        }
      } catch (e) {
        console.error("[Vitals] Async refresh failed:", e.message);
      }
      vitals.memory.usedFormatted = formatBytes(vitals.memory.used);
      vitals.memory.totalFormatted = formatBytes(vitals.memory.total);
      vitals.memory.freeFormatted = formatBytes(vitals.memory.free);
      vitals.disk.usedFormatted = formatBytes(vitals.disk.used);
      vitals.disk.totalFormatted = formatBytes(vitals.disk.total);
      vitals.disk.freeFormatted = formatBytes(vitals.disk.free);
      cachedVitals = vitals;
      lastVitalsUpdate = Date.now();
      vitalsRefreshing = false;
      console.log("[Vitals] Cache refreshed async");
    }
    setTimeout(() => refreshVitalsAsync(), 500);
    setInterval(() => refreshVitalsAsync(), VITALS_CACHE_TTL);
    function getSystemVitals2() {
      const now = Date.now();
      if (!cachedVitals || now - lastVitalsUpdate > VITALS_CACHE_TTL) {
        refreshVitalsAsync();
      }
      if (cachedVitals) return cachedVitals;
      return {
        hostname: "loading...",
        uptime: "",
        disk: {
          used: 0,
          free: 0,
          total: 0,
          percent: 0,
          usedFormatted: "-",
          totalFormatted: "-",
          freeFormatted: "-"
        },
        cpu: { loadAvg: [0, 0, 0], cores: 0, usage: 0 },
        memory: {
          used: 0,
          free: 0,
          total: 0,
          percent: 0,
          pressure: "normal",
          usedFormatted: "-",
          totalFormatted: "-",
          freeFormatted: "-"
        },
        temperature: null
      };
    }
    var cachedDeps = null;
    async function checkOptionalDeps2() {
      const isLinux = process.platform === "linux";
      const isMacOS = process.platform === "darwin";
      const platform = isLinux ? "linux" : isMacOS ? "darwin" : null;
      const results = [];
      if (!platform) {
        cachedDeps = results;
        return results;
      }
      const fs2 = require("fs");
      const path2 = require("path");
      const depsFile = path2.join(__dirname, "..", "config", "system-deps.json");
      let depsConfig;
      try {
        depsConfig = JSON.parse(fs2.readFileSync(depsFile, "utf8"));
      } catch {
        cachedDeps = results;
        return results;
      }
      const deps = depsConfig[platform] || [];
      const home = require("os").homedir();
      let pkgManager = null;
      if (isLinux) {
        for (const pm of ["apt", "dnf", "yum", "pacman", "apk"]) {
          const has = await runCmd(`which ${pm}`, { fallback: "" });
          if (has) {
            pkgManager = pm;
            break;
          }
        }
      } else if (isMacOS) {
        const hasBrew = await runCmd("which brew", { fallback: "" });
        if (hasBrew) pkgManager = "brew";
      }
      let isAppleSilicon = false;
      if (isMacOS) {
        const chip = await runCmd("sysctl -n machdep.cpu.brand_string", { fallback: "" });
        isAppleSilicon = /apple/i.test(chip);
      }
      for (const dep of deps) {
        if (dep.condition === "intel" && isAppleSilicon) continue;
        let installed = false;
        const hasBinary = await runCmd(`which ${dep.binary} 2>/dev/null`, { fallback: "" });
        if (hasBinary) {
          installed = true;
        } else if (isMacOS && dep.binary === "osx-cpu-temp") {
          const homebin = await runCmd(`test -x ${home}/bin/osx-cpu-temp && echo ok`, {
            fallback: ""
          });
          if (homebin) installed = true;
        }
        const installCmd = dep.install[pkgManager] || null;
        results.push({
          id: dep.id,
          name: dep.name,
          purpose: dep.purpose,
          affects: dep.affects,
          installed,
          installCmd,
          url: dep.url || null
        });
      }
      cachedDeps = results;
      const missing = results.filter((d) => !d.installed);
      if (missing.length > 0) {
        console.log("[Startup] Optional dependencies for enhanced vitals:");
        for (const dep of missing) {
          const action = dep.installCmd || dep.url || "see docs";
          console.log(`   \u{1F4A1} ${dep.name} \u2014 ${dep.purpose}: ${action}`);
        }
      }
      return results;
    }
    function getOptionalDeps2() {
      return cachedDeps;
    }
    module2.exports = {
      refreshVitalsAsync,
      getSystemVitals: getSystemVitals2,
      checkOptionalDeps: checkOptionalDeps2,
      getOptionalDeps: getOptionalDeps2,
      VITALS_CACHE_TTL
    };
  }
});

// src/auth.js
var require_auth = __commonJS({
  "src/auth.js"(exports2, module2) {
    var AUTH_HEADERS = {
      tailscale: {
        login: "tailscale-user-login",
        name: "tailscale-user-name",
        pic: "tailscale-user-profile-pic"
      },
      cloudflare: {
        email: "cf-access-authenticated-user-email"
      }
    };
    function checkAuth2(req, authConfig) {
      const mode = authConfig.mode;
      const remoteAddr = req.socket?.remoteAddress || "";
      const isLocalhost = remoteAddr === "127.0.0.1" || remoteAddr === "::1" || remoteAddr === "::ffff:127.0.0.1";
      if (isLocalhost) {
        return { authorized: true, user: { type: "localhost", login: "localhost" } };
      }
      if (mode === "none") {
        return { authorized: true, user: null };
      }
      if (mode === "token") {
        const authHeader = req.headers["authorization"] || "";
        const token = authHeader.replace(/^Bearer\s+/i, "");
        if (token && token === authConfig.token) {
          return { authorized: true, user: { type: "token" } };
        }
        return { authorized: false, reason: "Invalid or missing token" };
      }
      if (mode === "tailscale") {
        const login = (req.headers[AUTH_HEADERS.tailscale.login] || "").toLowerCase();
        const name = req.headers[AUTH_HEADERS.tailscale.name] || "";
        const pic = req.headers[AUTH_HEADERS.tailscale.pic] || "";
        if (!login) {
          return { authorized: false, reason: "Not accessed via Tailscale Serve" };
        }
        const isAllowed = authConfig.allowedUsers.some((allowed) => {
          if (allowed === "*") return true;
          if (allowed === login) return true;
          if (allowed.startsWith("*@")) {
            const domain = allowed.slice(2);
            return login.endsWith("@" + domain);
          }
          return false;
        });
        if (isAllowed) {
          return { authorized: true, user: { type: "tailscale", login, name, pic } };
        }
        return { authorized: false, reason: `User ${login} not in allowlist`, user: { login } };
      }
      if (mode === "cloudflare") {
        const email = (req.headers[AUTH_HEADERS.cloudflare.email] || "").toLowerCase();
        if (!email) {
          return { authorized: false, reason: "Not accessed via Cloudflare Access" };
        }
        const isAllowed = authConfig.allowedUsers.some((allowed) => {
          if (allowed === "*") return true;
          if (allowed === email) return true;
          if (allowed.startsWith("*@")) {
            const domain = allowed.slice(2);
            return email.endsWith("@" + domain);
          }
          return false;
        });
        if (isAllowed) {
          return { authorized: true, user: { type: "cloudflare", email } };
        }
        return { authorized: false, reason: `User ${email} not in allowlist`, user: { email } };
      }
      if (mode === "allowlist") {
        const clientIP = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "";
        const isAllowed = authConfig.allowedIPs.some((allowed) => {
          if (allowed === clientIP) return true;
          if (allowed.endsWith("/24")) {
            const prefix = allowed.slice(0, -3).split(".").slice(0, 3).join(".");
            return clientIP.startsWith(prefix + ".");
          }
          return false;
        });
        if (isAllowed) {
          return { authorized: true, user: { type: "ip", ip: clientIP } };
        }
        return { authorized: false, reason: `IP ${clientIP} not in allowlist` };
      }
      return { authorized: false, reason: "Unknown auth mode" };
    }
    function getUnauthorizedPage2(reason, user, authConfig) {
      const userInfo = user ? `<p class="user-info">Detected: ${user.login || user.email || user.ip || "unknown"}</p>` : "";
      return `<!DOCTYPE html>
<html>
<head>
    <title>Access Denied - Command Center</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #e8e8e8;
        }
        .container {
            text-align: center;
            padding: 3rem;
            background: rgba(255,255,255,0.05);
            border-radius: 16px;
            border: 1px solid rgba(255,255,255,0.1);
            max-width: 500px;
        }
        .icon { font-size: 4rem; margin-bottom: 1rem; }
        h1 { font-size: 1.8rem; margin-bottom: 1rem; color: #ff6b6b; }
        .reason { color: #aaa; margin-bottom: 1.5rem; font-size: 0.95rem; }
        .user-info { color: #ffeb3b; margin: 1rem 0; font-size: 0.9rem; }
        .instructions { color: #ccc; font-size: 0.85rem; line-height: 1.5; }
        .auth-mode { margin-top: 2rem; padding-top: 1rem; border-top: 1px solid rgba(255,255,255,0.1); color: #888; font-size: 0.75rem; }
        code { background: rgba(255,255,255,0.1); padding: 2px 6px; border-radius: 4px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="icon">\u{1F510}</div>
        <h1>Access Denied</h1>
        <div class="reason">${reason}</div>
        ${userInfo}
        <div class="instructions">
            <p>This dashboard requires authentication via <strong>${authConfig.mode}</strong>.</p>
            ${authConfig.mode === "tailscale" ? `<p style="margin-top:1rem">Make sure you're accessing via your Tailscale URL and your account is in the allowlist.</p>` : ""}
            ${authConfig.mode === "cloudflare" ? `<p style="margin-top:1rem">Make sure you're accessing via Cloudflare Access and your email is in the allowlist.</p>` : ""}
        </div>
        <div class="auth-mode">Auth mode: <code>${authConfig.mode}</code></div>
    </div>
</body>
</html>`;
    }
    module2.exports = { AUTH_HEADERS, checkAuth: checkAuth2, getUnauthorizedPage: getUnauthorizedPage2 };
  }
});

// src/privacy.js
var require_privacy = __commonJS({
  "src/privacy.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    function getPrivacyFilePath(dataDir) {
      return path2.join(dataDir, "privacy-settings.json");
    }
    function loadPrivacySettings2(dataDir) {
      try {
        const privacyFile = getPrivacyFilePath(dataDir);
        if (fs2.existsSync(privacyFile)) {
          return JSON.parse(fs2.readFileSync(privacyFile, "utf8"));
        }
      } catch (e) {
        console.error("Failed to load privacy settings:", e.message);
      }
      return {
        version: 1,
        hiddenTopics: [],
        hiddenSessions: [],
        hiddenCrons: [],
        hideHostname: false,
        updatedAt: null
      };
    }
    function savePrivacySettings2(dataDir, data) {
      try {
        if (!fs2.existsSync(dataDir)) {
          fs2.mkdirSync(dataDir, { recursive: true });
        }
        data.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        fs2.writeFileSync(getPrivacyFilePath(dataDir), JSON.stringify(data, null, 2));
        return true;
      } catch (e) {
        console.error("Failed to save privacy settings:", e.message);
        return false;
      }
    }
    module2.exports = {
      loadPrivacySettings: loadPrivacySettings2,
      savePrivacySettings: savePrivacySettings2
    };
  }
});

// src/operators.js
var require_operators = __commonJS({
  "src/operators.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    function loadOperators2(dataDir) {
      const operatorsFile = path2.join(dataDir, "operators.json");
      try {
        if (fs2.existsSync(operatorsFile)) {
          return JSON.parse(fs2.readFileSync(operatorsFile, "utf8"));
        }
      } catch (e) {
        console.error("Failed to load operators:", e.message);
      }
      return { version: 1, operators: [], roles: {} };
    }
    function saveOperators2(dataDir, data) {
      try {
        if (!fs2.existsSync(dataDir)) {
          fs2.mkdirSync(dataDir, { recursive: true });
        }
        const operatorsFile = path2.join(dataDir, "operators.json");
        fs2.writeFileSync(operatorsFile, JSON.stringify(data, null, 2));
        return true;
      } catch (e) {
        console.error("Failed to save operators:", e.message);
        return false;
      }
    }
    function getOperatorBySlackId2(dataDir, slackId) {
      const data = loadOperators2(dataDir);
      return data.operators.find((op) => op.id === slackId || op.metadata?.slackId === slackId);
    }
    var operatorsRefreshing = false;
    async function refreshOperatorsAsync(dataDir, getOpenClawDir2) {
      if (operatorsRefreshing) return;
      operatorsRefreshing = true;
      const toMs = (ts, fallback) => {
        if (typeof ts === "number" && Number.isFinite(ts)) return ts;
        if (typeof ts === "string") {
          const parsed = Date.parse(ts);
          if (Number.isFinite(parsed)) return parsed;
        }
        return fallback;
      };
      try {
        const openclawDir = getOpenClawDir2();
        const sessionsDir = path2.join(openclawDir, "agents", "main", "sessions");
        if (!fs2.existsSync(sessionsDir)) {
          operatorsRefreshing = false;
          return;
        }
        const files = fs2.readdirSync(sessionsDir).filter((f) => f.endsWith(".jsonl"));
        const operatorsMap = /* @__PURE__ */ new Map();
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1e3;
        for (const file of files) {
          const filePath = path2.join(sessionsDir, file);
          try {
            const stat = fs2.statSync(filePath);
            if (stat.mtimeMs < sevenDaysAgo) continue;
            const fd = fs2.openSync(filePath, "r");
            const buffer = Buffer.alloc(10240);
            const bytesRead = fs2.readSync(fd, buffer, 0, 10240, 0);
            fs2.closeSync(fd);
            const content = buffer.toString("utf8", 0, bytesRead);
            const lines = content.split("\n").slice(0, 20);
            for (const line of lines) {
              if (!line.trim()) continue;
              try {
                const entry = JSON.parse(line);
                if (entry.type !== "message" || !entry.message) continue;
                const msg = entry.message;
                if (msg.role !== "user") continue;
                let text = "";
                if (typeof msg.content === "string") {
                  text = msg.content;
                } else if (Array.isArray(msg.content)) {
                  const textPart = msg.content.find((c) => c.type === "text");
                  if (textPart) text = textPart.text || "";
                }
                if (!text) continue;
                const slackMatch = text.match(/\[Slack[^\]]*\]\s*([\w.-]+)\s*\(([A-Z0-9]+)\):/);
                if (slackMatch) {
                  const username = slackMatch[1];
                  const userId = slackMatch[2];
                  if (!operatorsMap.has(userId)) {
                    operatorsMap.set(userId, {
                      id: userId,
                      name: username,
                      username,
                      source: "slack",
                      firstSeen: toMs(entry.timestamp, stat.mtimeMs),
                      lastSeen: toMs(entry.timestamp, stat.mtimeMs),
                      sessionCount: 1
                    });
                  } else {
                    const op = operatorsMap.get(userId);
                    op.lastSeen = Math.max(op.lastSeen, toMs(entry.timestamp, stat.mtimeMs));
                    op.sessionCount++;
                  }
                  break;
                }
                const telegramMatch = text.match(/\[Telegram[^\]]*\]\s*([\w.-]+):/);
                if (telegramMatch) {
                  const username = telegramMatch[1];
                  const operatorId = `telegram:${username}`;
                  if (!operatorsMap.has(operatorId)) {
                    operatorsMap.set(operatorId, {
                      id: operatorId,
                      name: username,
                      username,
                      source: "telegram",
                      firstSeen: toMs(entry.timestamp, stat.mtimeMs),
                      lastSeen: toMs(entry.timestamp, stat.mtimeMs),
                      sessionCount: 1
                    });
                  } else {
                    const op = operatorsMap.get(operatorId);
                    op.lastSeen = Math.max(op.lastSeen, toMs(entry.timestamp, stat.mtimeMs));
                    op.sessionCount++;
                  }
                  break;
                }
                const discordSenderMatch = text.match(/"sender":\s*"(\d+)"/);
                const discordLabelMatch = text.match(/"label":\s*"([^"]+)"/);
                const discordUsernameMatch = text.match(/"username":\s*"([^"]+)"/);
                if (discordSenderMatch) {
                  const userId = discordSenderMatch[1];
                  const label = discordLabelMatch ? discordLabelMatch[1] : userId;
                  const username = discordUsernameMatch ? discordUsernameMatch[1] : label;
                  const opId = `discord:${userId}`;
                  if (!operatorsMap.has(opId)) {
                    operatorsMap.set(opId, {
                      id: opId,
                      discordId: userId,
                      name: label,
                      username,
                      source: "discord",
                      firstSeen: toMs(entry.timestamp, stat.mtimeMs),
                      lastSeen: toMs(entry.timestamp, stat.mtimeMs),
                      sessionCount: 1
                    });
                  } else {
                    const op = operatorsMap.get(opId);
                    op.lastSeen = Math.max(op.lastSeen, toMs(entry.timestamp, stat.mtimeMs));
                    op.sessionCount++;
                  }
                  break;
                }
              } catch (e) {
              }
            }
          } catch (e) {
          }
        }
        const existing = loadOperators2(dataDir);
        const existingMap = new Map(existing.operators.map((op) => [op.id, op]));
        for (const [id, autoOp] of operatorsMap) {
          if (existingMap.has(id)) {
            const manual = existingMap.get(id);
            manual.lastSeen = Math.max(manual.lastSeen || 0, autoOp.lastSeen);
            manual.sessionCount = (manual.sessionCount || 0) + autoOp.sessionCount;
          } else {
            existingMap.set(id, autoOp);
          }
        }
        const merged = {
          version: 1,
          operators: Array.from(existingMap.values()).sort(
            (a, b) => (b.lastSeen || 0) - (a.lastSeen || 0)
          ),
          roles: existing.roles || {},
          lastRefreshed: Date.now()
        };
        saveOperators2(dataDir, merged);
        console.log(`[Operators] Refreshed: ${merged.operators.length} operators detected`);
      } catch (e) {
        console.error("[Operators] Refresh failed:", e.message);
      }
      operatorsRefreshing = false;
    }
    function startOperatorsRefresh2(dataDir, getOpenClawDir2) {
      setTimeout(() => refreshOperatorsAsync(dataDir, getOpenClawDir2), 2e3);
      setInterval(() => refreshOperatorsAsync(dataDir, getOpenClawDir2), 5 * 60 * 1e3);
    }
    function calculateOperatorStats2(operatorData, allSessions) {
      const operatorsWithStats = operatorData.operators.map((op) => {
        const userSessions = allSessions.filter((s) => {
          const userId = s.originator?.userId;
          if (!userId) return false;
          return userId === op.id || userId === op.metadata?.slackId;
        });
        return {
          ...op,
          stats: {
            activeSessions: userSessions.filter((s) => s.active).length,
            totalSessions: userSessions.length,
            lastSeen: userSessions.length > 0 ? new Date(
              Date.now() - Math.min(...userSessions.map((s) => s.minutesAgo)) * 6e4
            ).toISOString() : op.lastSeen
          }
        };
      });
      return { ...operatorData, operators: operatorsWithStats };
    }
    module2.exports = {
      loadOperators: loadOperators2,
      saveOperators: saveOperators2,
      getOperatorBySlackId: getOperatorBySlackId2,
      refreshOperatorsAsync,
      startOperatorsRefresh: startOperatorsRefresh2,
      calculateOperatorStats: calculateOperatorStats2
    };
  }
});

// src/topics.js
var require_topics = __commonJS({
  "src/topics.js"(exports2, module2) {
    var TOPIC_PATTERNS = {
      dashboard: ["dashboard", "command center", "ui", "interface", "status page"],
      scheduling: ["cron", "schedule", "timer", "reminder", "alarm", "periodic", "interval"],
      heartbeat: [
        "heartbeat",
        "heartbeat_ok",
        "poll",
        "health check",
        "ping",
        "keepalive",
        "monitoring"
      ],
      memory: ["memory", "remember", "recall", "notes", "journal", "log", "context"],
      Slack: ["slack", "channel", "#cc-", "thread", "mention", "dm", "workspace"],
      email: ["email", "mail", "inbox", "gmail", "send email", "unread", "compose"],
      calendar: ["calendar", "event", "meeting", "appointment", "schedule", "gcal"],
      coding: [
        "code",
        "script",
        "function",
        "debug",
        "error",
        "bug",
        "implement",
        "refactor",
        "programming"
      ],
      git: [
        "git",
        "commit",
        "branch",
        "merge",
        "push",
        "pull",
        "repository",
        "pr",
        "pull request",
        "github"
      ],
      "file editing": ["file", "edit", "write", "read", "create", "delete", "modify", "save"],
      API: ["api", "endpoint", "request", "response", "webhook", "integration", "rest", "graphql"],
      research: ["search", "research", "lookup", "find", "investigate", "learn", "study"],
      browser: ["browser", "webpage", "website", "url", "click", "navigate", "screenshot", "web_fetch"],
      "Quip export": ["quip", "export", "document", "spreadsheet"],
      finance: ["finance", "investment", "stock", "money", "budget", "bank", "trading", "portfolio"],
      home: ["home", "automation", "lights", "thermostat", "smart home", "iot", "homekit"],
      health: ["health", "fitness", "workout", "exercise", "weight", "sleep", "nutrition"],
      travel: ["travel", "flight", "hotel", "trip", "vacation", "booking", "airport"],
      food: ["food", "recipe", "restaurant", "cooking", "meal", "order", "delivery"],
      subagent: ["subagent", "spawn", "sub-agent", "delegate", "worker", "parallel"],
      tools: ["tool", "exec", "shell", "command", "terminal", "bash", "run"]
    };
    function detectTopics(text) {
      if (!text) return [];
      const lowerText = text.toLowerCase();
      const scores = {};
      for (const [topic, keywords] of Object.entries(TOPIC_PATTERNS)) {
        let score = 0;
        for (const keyword of keywords) {
          if (keyword.length <= 3) {
            const regex = new RegExp(`\\b${keyword}\\b`, "i");
            if (regex.test(lowerText)) score++;
          } else if (lowerText.includes(keyword)) {
            score++;
          }
        }
        if (score > 0) {
          scores[topic] = score;
        }
      }
      if (Object.keys(scores).length === 0) return [];
      const bestScore = Math.max(...Object.values(scores));
      const threshold = Math.max(2, bestScore * 0.5);
      return Object.entries(scores).filter(([_, score]) => score >= threshold || score >= 1 && bestScore <= 2).sort((a, b) => b[1] - a[1]).map(([topic, _]) => topic);
    }
    module2.exports = { TOPIC_PATTERNS, detectTopics };
  }
});

// src/channel-directory.js
var require_channel_directory = __commonJS({
  "src/channel-directory.js"(exports2, module2) {
    var { stripVTControlCharacters } = require("node:util");
    function createChannelDirectory({ run, now = Date.now, refreshMs = 3e5 }) {
      const scopes = /* @__PURE__ */ new Map();
      function lookup(provider, id, account = "") {
        if (!["slack", "discord"].includes(provider) || !id || !/^[a-zA-Z0-9_-]*$/.test(account))
          return { name: null, status: "unavailable" };
        const key = JSON.stringify([provider, account]);
        if (!scopes.has(key)) {
          if (scopes.size >= 8) return { name: null, status: "unavailable" };
          scopes.set(key, {
            names: /* @__PURE__ */ new Map(),
            nextCheck: 0,
            pending: null,
            status: "loading",
            observedAt: null
          });
        }
        const scope = scopes.get(key);
        if (!scope.pending && now() >= scope.nextCheck) {
          scope.nextCheck = now() + refreshMs;
          scope.pending = Promise.resolve().then(async () => {
            try {
              const args2 = [
                "directory",
                "groups",
                "list",
                "--channel",
                provider,
                "--limit",
                "1000",
                "--json"
              ];
              if (account) args2.push("--account", account);
              const raw = await run(args2, { timeout: 1e4 });
              if (typeof raw !== "string" || Buffer.byteLength(raw) > 4 * 1024 * 1024)
                throw Error("invalid_directory");
              const rows = JSON.parse(stripVTControlCharacters(raw));
              if (!Array.isArray(rows) || rows.length > 1e3) throw Error("invalid_directory");
              const names = /* @__PURE__ */ new Map();
              for (const row of rows) {
                if (typeof row?.id !== "string" || typeof row.name !== "string") continue;
                const name = row.name.trim().slice(0, 120);
                const channelId = row.id.replace(/^channel:/, "").toLowerCase();
                if (!name || !/^[a-z0-9_-]+$/i.test(channelId)) continue;
                if (names.has(channelId) && names.get(channelId) !== name)
                  throw Error("ambiguous_directory");
                names.set(channelId, name);
              }
              scope.names = names;
              scope.status = rows.length === 1e3 ? "partial" : "available";
              scope.observedAt = now();
            } catch {
              scope.status = scope.observedAt === null ? "unavailable" : "stale";
            } finally {
              scope.pending = null;
              scope.nextCheck = now() + refreshMs;
            }
          });
        }
        return {
          name: scope.names.get(id.toLowerCase()) || null,
          status: scope.status,
          observedAt: scope.observedAt
        };
      }
      return { lookup, settled: () => Promise.all([...scopes.values()].map((s) => s.pending)) };
    }
    module2.exports = { createChannelDirectory };
  }
});

// src/sessions.js
var require_sessions = __commonJS({
  "src/sessions.js"(exports2, module2) {
    var { SESSION_LIST_COMMAND } = require_openclaw();
    var fs2 = require("fs");
    var path2 = require("path");
    var { detectTopics } = require_topics();
    var { createChannelDirectory } = require_channel_directory();
    var CHANNEL_MAP = {};
    function parseSessionLabel(key, resolvedName = null) {
      const parts = key.split(":");
      if (parts.includes("slack") || parts.includes("discord")) {
        const channelIdx = parts.indexOf("channel");
        if (channelIdx >= 0 && parts[channelIdx + 1]) {
          const channelName = resolvedName || (parts.includes("slack") ? "Slack channel" : "Discord channel");
          if (parts.includes("thread")) {
            const threadTs = parts[parts.indexOf("thread") + 1];
            const ts = parseFloat(threadTs);
            const date = new Date(ts * 1e3);
            const timeStr = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
            return `${channelName} thread @ ${timeStr}`;
          }
          return channelName;
        }
      }
      if (key.includes("telegram")) {
        return "\u{1F4F1} Telegram";
      }
      if (key === "agent:main:main") {
        return "\u{1F3E0} Main Session";
      }
      return key.length > 40 ? key.slice(0, 37) + "..." : key;
    }
    function createSessionsModule2(deps) {
      const { getOpenClawDir: getOpenClawDir2, getOperatorBySlackId: getOperatorBySlackId2, runOpenClaw: runOpenClaw2, runOpenClawAsync: runOpenClawAsync2, extractJSON: extractJSON2 } = deps;
      const directory = deps.channelDirectory || createChannelDirectory({ run: runOpenClawAsync2 });
      function channelIdentity(session) {
        const parts = (session.key || "").split(":");
        const provider = parts.includes("slack") ? "slack" : parts.includes("discord") ? "discord" : null;
        const index = parts.indexOf("channel");
        if (!provider || index < 0 || !parts[index + 1]) return null;
        const id = parts[index + 1];
        const account = session.accountId || session.origin?.accountId || session.deliveryContext?.accountId || "";
        const result = directory.lookup(provider, id, account);
        const metadataName = session.groupChannel;
        const readableMetadata = typeof metadataName === "string" && !metadataName.toLowerCase().includes(id.toLowerCase()) ? metadataName : null;
        const name = result.name ? `#${result.name.replace(/^#/, "")}` : readableMetadata;
        return {
          channelId: id,
          channelName: name,
          channelNameStatus: result.name ? result.status : readableMetadata ? "metadata" : "unresolved",
          channelAccount: account,
          channelNameObservedAt: result.observedAt || null
        };
      }
      let sessionsCache = { sessions: [], raw: [], timestamp: 0, refreshing: false };
      let sessionsRefreshPromise = null;
      const detailCache = /* @__PURE__ */ new Map();
      const SESSIONS_CACHE_TTL = 6e4;
      const transcriptMetadataCache = /* @__PURE__ */ new Map();
      let transcriptPathIndex = null;
      let transcriptPathIndexTimestamp = 0;
      const TRANSCRIPT_PATH_INDEX_TTL = 3e5;
      function getSessionsDir() {
        const openclawDir = getOpenClawDir2();
        return path2.join(openclawDir, "agents", "main", "sessions");
      }
      function getBaseSessionIdFromTranscriptFile(file) {
        if (!file.endsWith(".jsonl") || file.includes(".deleted.")) return null;
        const name = file.slice(0, -".jsonl".length);
        const exactUuidMatch = name.match(
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        );
        if (exactUuidMatch) return { sessionId: name, exact: true };
        const suffixedUuidMatch = name.match(
          /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-/i
        );
        if (suffixedUuidMatch) return { sessionId: suffixedUuidMatch[1], exact: false };
        return { sessionId: name, exact: true };
      }
      function getTranscriptPathIndex() {
        const now = Date.now();
        if (transcriptPathIndex && now - transcriptPathIndexTimestamp < TRANSCRIPT_PATH_INDEX_TTL) {
          return transcriptPathIndex;
        }
        const sessionsDir = getSessionsDir();
        const index = /* @__PURE__ */ new Map();
        try {
          const files = fs2.readdirSync(sessionsDir);
          for (const file of files) {
            const transcript = getBaseSessionIdFromTranscriptFile(file);
            if (!transcript) continue;
            if (!index.has(transcript.sessionId) || transcript.exact) {
              index.set(transcript.sessionId, path2.join(sessionsDir, file));
            }
          }
        } catch (e) {
        }
        transcriptPathIndex = index;
        transcriptPathIndexTimestamp = now;
        return transcriptPathIndex;
      }
      function findTranscriptPath(sessionId) {
        if (!sessionId) return null;
        const exactPath = path2.join(getSessionsDir(), `${sessionId}.jsonl`);
        if (fs2.existsSync(exactPath)) return exactPath;
        return getTranscriptPathIndex().get(sessionId) || null;
      }
      function readTranscriptPrefix(transcriptPath, maxBytes = 5e4) {
        const fd = fs2.openSync(transcriptPath, "r");
        try {
          const buffer = Buffer.alloc(maxBytes);
          const bytesRead = fs2.readSync(fd, buffer, 0, maxBytes, 0);
          return buffer.toString("utf8", 0, bytesRead);
        } finally {
          fs2.closeSync(fd);
        }
      }
      function extractOriginatorFromLines(lines) {
        for (let i = 0; i < Math.min(lines.length, 10); i++) {
          try {
            const entry = JSON.parse(lines[i]);
            if (entry.type !== "message" || !entry.message) continue;
            const msg = entry.message;
            if (msg.role !== "user") continue;
            let text = "";
            if (typeof msg.content === "string") {
              text = msg.content;
            } else if (Array.isArray(msg.content)) {
              const textPart = msg.content.find((c) => c.type === "text");
              if (textPart) text = textPart.text || "";
            }
            if (!text) continue;
            const slackUserMatch = text.match(/\]\s*([\w.-]+)\s*\(([A-Z0-9]+)\):/);
            if (slackUserMatch) {
              const username = slackUserMatch[1];
              const userId = slackUserMatch[2];
              const operator = getOperatorBySlackId2(userId);
              return {
                userId,
                username,
                displayName: operator?.name || username,
                role: operator?.role || "user",
                avatar: operator?.avatar || null
              };
            }
            const senderIdMatch = text.match(/"sender_id":\s*"([A-Z0-9]+)"/);
            const senderMatch = text.match(/"sender":\s*"([^"]+)"/);
            if (senderIdMatch) {
              const userId = senderIdMatch[1];
              const username = senderMatch ? senderMatch[1] : userId;
              const operator = getOperatorBySlackId2(userId);
              return {
                userId,
                username,
                displayName: operator?.name || username,
                role: operator?.role || "user",
                avatar: operator?.avatar || null
              };
            }
          } catch (e) {
          }
        }
        return null;
      }
      function extractTopicFromLines(lines) {
        let textSamples = [];
        for (const line of lines.slice(0, 30)) {
          try {
            const entry = JSON.parse(line);
            if (entry.type === "message" && entry.message?.content) {
              const msgContent = entry.message.content;
              if (Array.isArray(msgContent)) {
                msgContent.forEach((c) => {
                  if (c.type === "text" && c.text) {
                    textSamples.push(c.text.slice(0, 500));
                  }
                });
              } else if (typeof msgContent === "string") {
                textSamples.push(msgContent.slice(0, 500));
              }
            }
          } catch (e) {
          }
        }
        if (textSamples.length === 0) return null;
        const topics = detectTopics(textSamples.join(" "));
        return topics.length > 0 ? topics.slice(0, 2).join(", ") : null;
      }
      function getSessionMetadata(sessionId) {
        if (!sessionId) return { originator: null, topic: null };
        try {
          const transcriptPath = findTranscriptPath(sessionId);
          if (!transcriptPath) return { originator: null, topic: null };
          const stat = fs2.statSync(transcriptPath);
          const cached = transcriptMetadataCache.get(sessionId);
          if (cached && cached.transcriptPath === transcriptPath && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
            return cached.metadata;
          }
          const content = readTranscriptPrefix(transcriptPath, 5e4);
          const lines = content.split("\n").filter((l) => l.trim());
          const metadata = {
            originator: extractOriginatorFromLines(lines),
            topic: extractTopicFromLines(lines)
          };
          transcriptMetadataCache.set(sessionId, {
            transcriptPath,
            mtimeMs: stat.mtimeMs,
            size: stat.size,
            metadata
          });
          return metadata;
        } catch (e) {
          return { originator: null, topic: null };
        }
      }
      function getSessionOriginator(sessionId) {
        return getSessionMetadata(sessionId).originator;
      }
      function getSessionTopic(sessionId) {
        return getSessionMetadata(sessionId).topic;
      }
      function mapSession(s) {
        const minutesAgo = typeof s.ageMs === "number" && s.ageMs >= 0 ? s.ageMs / 6e4 : Infinity;
        let channel = "other";
        if (s.key.includes("slack")) channel = "slack";
        else if (s.key.includes("telegram")) channel = "telegram";
        else if (s.key.includes("discord")) channel = "discord";
        else if (s.key.includes("signal")) channel = "signal";
        else if (s.key.includes("whatsapp")) channel = "whatsapp";
        let sessionType = "channel";
        if (s.key.includes(":subagent:")) sessionType = "subagent";
        else if (s.key.includes(":cron:")) sessionType = "cron";
        else if (s.key === "agent:main:main") sessionType = "main";
        const metadata = getSessionMetadata(s.sessionId);
        const originator = metadata.originator;
        const identity = channelIdentity(s);
        const label = identity ? parseSessionLabel(s.key, identity.channelName) : s.groupChannel || s.displayName || parseSessionLabel(s.key);
        const topic = metadata.topic;
        const totalTokens = s.totalTokens || 0;
        const sessionAgeMinutes = Math.max(1, Math.min(minutesAgo, 24 * 60));
        const burnRate = Math.round(totalTokens / sessionAgeMinutes);
        return {
          sessionKey: s.key,
          sessionId: s.sessionId,
          label,
          ...identity,
          groupChannel: identity?.channelName || s.groupChannel || null,
          displayName: s.displayName || null,
          kind: s.kind,
          channel,
          sessionType,
          active: minutesAgo < 15,
          recentlyActive: minutesAgo < 60,
          minutesAgo: Math.round(minutesAgo),
          tokens: s.totalTokens || 0,
          lifetimeTokens: typeof s.totalTokens === "number" ? s.totalTokens : null,
          inputTokens: typeof s.inputTokens === "number" ? s.inputTokens : null,
          outputTokens: typeof s.outputTokens === "number" ? s.outputTokens : null,
          model: s.model,
          originator,
          topic,
          metrics: {
            burnRate,
            toolCalls: 0,
            minutesActive: Math.max(1, Math.min(Math.round(minutesAgo), 24 * 60))
          }
        };
      }
      function refreshSessionsCache() {
        if (sessionsRefreshPromise) return sessionsRefreshPromise;
        sessionsRefreshPromise = performSessionsRefresh().finally(() => {
          sessionsRefreshPromise = null;
        });
        return sessionsRefreshPromise;
      }
      async function performSessionsRefresh() {
        sessionsCache.refreshing = true;
        try {
          const output = await runOpenClawAsync2(`${SESSION_LIST_COMMAND} --json`);
          const jsonStr = extractJSON2(output);
          if (jsonStr) {
            const data = JSON.parse(jsonStr);
            const sessions2 = data.sessions || [];
            const mapped = sessions2.map((s) => mapSession(s));
            const withOriginator = mapped.filter((s) => s.originator != null);
            sessionsCache = {
              sessions: mapped,
              raw: sessions2,
              timestamp: Date.now(),
              refreshing: false
            };
            console.log(
              `[Sessions Cache] Refreshed: ${mapped.length} sessions (${withOriginator.length} with originator)`
            );
          }
        } catch (e) {
          console.error("[Sessions Cache] Refresh error:", e.message);
        }
        sessionsCache.refreshing = false;
      }
      function getSessionsCached() {
        const now = Date.now();
        const isStale = now - sessionsCache.timestamp > SESSIONS_CACHE_TTL;
        if (isStale && !sessionsCache.refreshing) {
          refreshSessionsCache();
        }
        return sessionsCache.sessions.map((session, index) => {
          const identity = channelIdentity(sessionsCache.raw[index] || { key: session.sessionKey });
          return identity ? {
            ...session,
            ...identity,
            label: parseSessionLabel(session.sessionKey, identity.channelName),
            groupChannel: identity.channelName
          } : session;
        });
      }
      function getSessions(options = {}) {
        const limit = Object.prototype.hasOwnProperty.call(options, "limit") ? options.limit : 20;
        const returnCount = options.returnCount || false;
        if (limit === null) {
          const cached = getSessionsCached();
          const totalCount = cached.length;
          return returnCount ? { sessions: cached, totalCount } : cached;
        }
        try {
          const output = runOpenClaw2(`${SESSION_LIST_COMMAND} --json`);
          const jsonStr = extractJSON2(output);
          if (jsonStr) {
            const data = JSON.parse(jsonStr);
            const totalCount = data.count || data.sessions?.length || 0;
            let sessions2 = data.sessions || [];
            if (limit != null) {
              sessions2 = sessions2.slice(0, limit);
            }
            const mapped = sessions2.map((s) => mapSession(s));
            return returnCount ? { sessions: mapped, totalCount } : mapped;
          }
        } catch (e) {
          console.error("Failed to get sessions:", e.message);
        }
        return returnCount ? { sessions: [], totalCount: 0 } : [];
      }
      function readTranscript(sessionId, { withStatus = false } = {}) {
        const result = (entries, available) => withStatus ? { entries, available } : entries;
        const transcriptPath = findTranscriptPath(sessionId);
        try {
          if (!transcriptPath) return result([], false);
          const content = fs2.readFileSync(transcriptPath, "utf8");
          const entries = content.trim().split("\n").map((line) => {
            try {
              return JSON.parse(line);
            } catch {
              return null;
            }
          }).filter(Boolean);
          return result(entries, !content.trim() || entries.length > 0);
        } catch (e) {
          console.error("Failed to read transcript:", e.message);
          return result([], false);
        }
      }
      function getSessionDetail(sessionKey, supplied = {}) {
        try {
          const listOutput = supplied.sessionInfo ? null : runOpenClaw2(`${SESSION_LIST_COMMAND} --json`);
          let sessionInfo = supplied.sessionInfo || null;
          const jsonStr = extractJSON2(listOutput);
          if (jsonStr) {
            const data = JSON.parse(jsonStr);
            sessionInfo = data.sessions?.find((s) => s.key === sessionKey);
          }
          if (!sessionInfo) {
            return { error: "Session not found" };
          }
          const { entries: transcript, available: transcriptAvailable } = supplied.transcript || readTranscript(sessionInfo.sessionId, { withStatus: true });
          let messages = [];
          let tools = {};
          let facts = [];
          let needsAttention = [];
          let totalInputTokens = 0;
          let totalOutputTokens = 0;
          let totalCacheRead = 0;
          let totalCacheWrite = 0;
          let totalCost = 0;
          let detectedModel = sessionInfo.model || null;
          transcript.forEach((entry) => {
            if (entry.type !== "message" || !entry.message) return;
            const msg = entry.message;
            if (!msg.role) return;
            if (msg.usage) {
              totalInputTokens += msg.usage.input || msg.usage.inputTokens || 0;
              totalOutputTokens += msg.usage.output || msg.usage.outputTokens || 0;
              totalCacheRead += msg.usage.cacheRead || msg.usage.cacheReadTokens || 0;
              totalCacheWrite += msg.usage.cacheWrite || msg.usage.cacheWriteTokens || 0;
              if (msg.usage.cost?.total) totalCost += msg.usage.cost.total;
            }
            if (msg.role === "assistant" && msg.model && !detectedModel) {
              detectedModel = msg.model;
            }
            let text = "";
            if (typeof msg.content === "string") {
              text = msg.content;
            } else if (Array.isArray(msg.content)) {
              const textPart = msg.content.find((c) => c.type === "text");
              if (textPart) text = textPart.text || "";
              msg.content.filter((c) => c.type === "toolCall" || c.type === "tool_use").forEach((tc) => {
                const name = tc.name || tc.tool || "unknown";
                tools[name] = (tools[name] || 0) + 1;
              });
            }
            if (text && msg.role !== "toolResult") {
              messages.push({ role: msg.role, text, timestamp: entry.timestamp });
            }
            if (msg.role === "user" && text) {
              const lowerText = text.toLowerCase();
              if (text.includes("?")) {
                const questions = text.match(/[^.!?\n]*\?/g) || [];
                questions.slice(0, 2).forEach((q) => {
                  if (q.length > 15 && q.length < 200) {
                    needsAttention.push(`\u2753 ${q.trim()}`);
                  }
                });
              }
              if (lowerText.includes("todo") || lowerText.includes("remind") || lowerText.includes("need to")) {
                const match = text.match(/(?:todo|remind|need to)[^.!?\n]*/i);
                if (match) needsAttention.push(`\u{1F4CB} ${match[0].slice(0, 100)}`);
              }
            }
            if (msg.role === "assistant" && text) {
              const lowerText = text.toLowerCase();
              ["\u2705", "done", "created", "updated", "fixed", "deployed"].forEach((keyword) => {
                if (lowerText.includes(keyword)) {
                  const lines = text.split("\n").filter((l) => l.toLowerCase().includes(keyword));
                  lines.slice(0, 2).forEach((line) => {
                    if (line.length > 5 && line.length < 150) {
                      facts.push(line.trim().slice(0, 100));
                    }
                  });
                }
              });
            }
          });
          let summary = transcriptAvailable ? "No activity yet." : "Transcript unavailable \u2014 session metadata only.";
          const userMessages = messages.filter((m) => m.role === "user");
          const assistantMessages = messages.filter((m) => m.role === "assistant");
          let topics = [];
          if (messages.length > 0) {
            summary = `${messages.length}${supplied.recent ? " recent" : ""} messages (${userMessages.length} user, ${assistantMessages.length} assistant). `;
            const allText = messages.map((m) => m.text).join(" ");
            topics = detectTopics(allText);
            if (topics.length > 0) {
              summary += `Topics: ${topics.join(", ")}.`;
            }
          }
          const toolsArray = Object.entries(tools).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
          const ageMs = sessionInfo.ageMs || 0;
          const lastActive = ageMs < 6e4 ? "Just now" : ageMs < 36e5 ? `${Math.round(ageMs / 6e4)} minutes ago` : ageMs < 864e5 ? `${Math.round(ageMs / 36e5)} hours ago` : `${Math.round(ageMs / 864e5)} days ago`;
          const identity = channelIdentity({ ...sessionInfo, key: sessionKey });
          const channelDisplay = identity?.channelName || (identity ? parseSessionLabel(sessionKey) : sessionInfo.groupChannel || sessionInfo.displayName || parseSessionLabel(sessionKey));
          const finalTotalTokens = supplied.recent ? sessionInfo.totalTokens || 0 : totalInputTokens + totalOutputTokens || sessionInfo.totalTokens || 0;
          const finalInputTokens = supplied.recent ? sessionInfo.inputTokens || 0 : totalInputTokens || sessionInfo.inputTokens || 0;
          const finalOutputTokens = supplied.recent ? sessionInfo.outputTokens || 0 : totalOutputTokens || sessionInfo.outputTokens || 0;
          const modelDisplay = (detectedModel || sessionInfo.model || "-").replace("anthropic/", "").replace("openai/", "");
          return {
            key: sessionKey,
            transcriptAvailable,
            kind: sessionInfo.kind,
            channel: channelDisplay,
            ...identity,
            groupChannel: channelDisplay,
            model: modelDisplay,
            tokens: finalTotalTokens,
            inputTokens: finalInputTokens,
            outputTokens: finalOutputTokens,
            cacheRead: supplied.recent ? null : totalCacheRead,
            cacheWrite: supplied.recent ? null : totalCacheWrite,
            historyScope: supplied.recent ? "Recent messages only; metadata totals cover the session." : null,
            estCost: !supplied.recent && totalCost > 0 ? `$${totalCost.toFixed(4)}` : null,
            lastActive,
            summary,
            topics,
            // Array of detected topics
            facts: [...new Set(facts)].slice(0, 8),
            needsAttention: [...new Set(needsAttention)].slice(0, 5),
            tools: toolsArray.slice(0, 10),
            messages: messages.slice(-15).reverse().map((m) => ({
              role: m.role,
              text: m.text.slice(0, 500)
            }))
          };
        } catch (e) {
          console.error("Failed to get session detail:", e.message);
          return { error: e.message };
        }
      }
      async function getSessionDetailAsync(sessionKey) {
        if (!sessionsCache.timestamp) {
          void refreshSessionsCache();
          return { error: "Session catalog is loading; retry shortly." };
        } else getSessionsCached();
        const sessionInfo = sessionsCache.raw.find((s) => s.key === sessionKey);
        if (!sessionInfo)
          return {
            error: sessionsCache.timestamp ? "Session not found" : "Session catalog unavailable; retry shortly."
          };
        const cached = detailCache.get(sessionKey);
        if (cached && cached.sessionId === sessionInfo.sessionId && Date.now() - cached.timestamp < 3e4)
          return cached.promise;
        const entry = { timestamp: Date.now(), sessionId: sessionInfo.sessionId, promise: null };
        entry.promise = (async () => {
          try {
            const output = await runOpenClawAsync2(
              [
                "gateway",
                "call",
                "chat.history",
                "--params",
                JSON.stringify({ sessionKey, limit: 50 }),
                "--timeout",
                "5000",
                "--json"
              ],
              { timeout: 7e3 }
            );
            const data = JSON.parse(extractJSON2(output));
            if (data?.sessionKey === sessionKey && (!data.sessionId || data.sessionId === sessionInfo.sessionId) && Array.isArray(data.messages)) {
              return getSessionDetail(sessionKey, {
                sessionInfo,
                recent: true,
                transcript: {
                  available: true,
                  entries: data.messages.map((message) => ({
                    type: "message",
                    message,
                    timestamp: message.timestamp
                  }))
                }
              });
            }
          } catch {
          }
          return getSessionDetail(sessionKey, { sessionInfo });
        })();
        detailCache.set(sessionKey, entry);
        while (detailCache.size > 100) detailCache.delete(detailCache.keys().next().value);
        return entry.promise;
      }
      return {
        findTranscriptPath,
        getSessionOriginator,
        getSessionTopic,
        mapSession,
        refreshSessionsCache,
        getSessionsCached,
        getCatalogStatus: () => ({
          observedAt: sessionsCache.timestamp ? new Date(sessionsCache.timestamp).toISOString() : null,
          status: !sessionsCache.timestamp ? "loading" : Date.now() - sessionsCache.timestamp > SESSIONS_CACHE_TTL ? "stale" : "ready",
          refreshing: sessionsCache.refreshing
        }),
        getSessions,
        readTranscript,
        getSessionDetail,
        getSessionDetailAsync,
        parseSessionLabel
      };
    }
    module2.exports = { createSessionsModule: createSessionsModule2, CHANNEL_MAP };
  }
});

// src/cron.js
var require_cron = __commonJS({
  "src/cron.js"(exports2, module2) {
    var fs2 = require("fs");
    var { stripVTControlCharacters } = require("node:util");
    var path2 = require("path");
    function cronToHuman(expr) {
      if (!expr || expr === "\u2014") return null;
      const parts = expr.trim().split(/\s+/);
      if (parts.length < 5) return null;
      if (parts.length > 5) return expr;
      const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      function formatTime(h, m) {
        const hNum = parseInt(h, 10);
        const mNum = parseInt(m, 10);
        if (isNaN(hNum)) return null;
        const ampm = hNum >= 12 ? "pm" : "am";
        const h12 = hNum === 0 ? 12 : hNum > 12 ? hNum - 12 : hNum;
        return mNum === 0 ? `${h12}${ampm}` : `${h12}:${mNum.toString().padStart(2, "0")}${ampm}`;
      }
      if (minute === "*" && hour === "*" && dayOfMonth === "*" && month === "*" && dayOfWeek === "*") {
        return "Every minute";
      }
      if (minute.startsWith("*/")) {
        const interval = minute.slice(2);
        return `Every ${interval} minutes`;
      }
      if (hour.startsWith("*/")) {
        const interval = hour.slice(2);
        const minStr = minute === "0" ? "" : `:${minute.padStart(2, "0")}`;
        return `Every ${interval} hours${minStr ? " at " + minStr : ""}`;
      }
      if (minute !== "*" && hour === "*" && dayOfMonth === "*" && month === "*" && dayOfWeek === "*") {
        return `Hourly at :${minute.padStart(2, "0")}`;
      }
      let timeStr = "";
      if (minute !== "*" && hour !== "*" && !hour.startsWith("*/")) {
        timeStr = formatTime(hour, minute);
      }
      if (timeStr && dayOfMonth === "*" && month === "*" && dayOfWeek === "*") {
        return `Daily at ${timeStr}`;
      }
      if ((dayOfWeek === "1-5" || dayOfWeek === "MON-FRI") && dayOfMonth === "*" && month === "*") {
        return timeStr ? `Weekdays at ${timeStr}` : "Weekdays";
      }
      if ((dayOfWeek === "0,6" || dayOfWeek === "6,0") && dayOfMonth === "*" && month === "*") {
        return timeStr ? `Weekends at ${timeStr}` : "Weekends";
      }
      if (dayOfMonth === "*" && month === "*" && dayOfWeek !== "*") {
        const days = dayOfWeek.split(",").map((d) => {
          const num = parseInt(d, 10);
          return dayNames[num] || d;
        });
        const dayStr = days.length === 1 ? days[0] : days.join(", ");
        return timeStr ? `${dayStr} at ${timeStr}` : `Every ${dayStr}`;
      }
      if (dayOfMonth !== "*" && month === "*" && dayOfWeek === "*") {
        const day = parseInt(dayOfMonth, 10);
        const suffix = day === 1 || day === 21 || day === 31 ? "st" : day === 2 || day === 22 ? "nd" : day === 3 || day === 23 ? "rd" : "th";
        return timeStr ? `${day}${suffix} of month at ${timeStr}` : `${day}${suffix} of every month`;
      }
      if (timeStr) {
        return `At ${timeStr}`;
      }
      return expr;
    }
    function normalizeJobs(jobs) {
      return jobs.map((j) => {
        if (!j || typeof j.id !== "string") throw new Error("invalid_cron_job");
        const schedule = j.schedule || {};
        let scheduleStr = "\u2014", scheduleHuman = null;
        if (schedule.kind === "cron" && typeof schedule.expr === "string") {
          scheduleStr = schedule.expr;
          scheduleHuman = cronToHuman(schedule.expr);
        } else if (["once", "at"].includes(schedule.kind)) {
          scheduleStr = "once";
          scheduleHuman = "One-time";
        } else if (schedule.kind === "every" && Number.isFinite(schedule.everyMs)) {
          scheduleStr = `every ${schedule.everyMs / 1e3}s`;
        }
        const nextMs = j.nextRunAtMs ?? j.state?.nextRunAtMs;
        let nextRun = "\u2014";
        if (Number.isFinite(nextMs)) {
          const mins = Math.round((nextMs - Date.now()) / 6e4);
          nextRun = mins < 0 ? "overdue" : mins < 60 ? `${mins}m` : mins < 1440 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;
        }
        return {
          id: j.id,
          name: typeof j.name === "string" ? j.name : j.id.slice(0, 8),
          schedule: scheduleStr,
          scheduleHuman,
          nextRun,
          enabled: j.enabled !== false,
          lastStatus: j.lastRunStatus ?? j.state?.lastStatus
        };
      });
    }
    function getCronJobs(getOpenClawDir2) {
      try {
        const file = path2.join(getOpenClawDir2(), "cron", "jobs.json");
        if (fs2.existsSync(file))
          return normalizeJobs(JSON.parse(fs2.readFileSync(file, "utf8")).jobs || []);
      } catch {
      }
      return [];
    }
    function createCronHost2({ run, now = Date.now, refreshMs = 3e4 }) {
      let snapshot = { jobs: [], status: "loading", observedAt: null }, pending = null, nextCheck = 0;
      function refresh() {
        if (pending) return pending;
        nextCheck = now() + refreshMs;
        pending = Promise.resolve().then(async () => {
          try {
            const raw = await run(
              ["cron", "list", "--agent", "main", "--all", "--json", "--timeout", "5000"],
              { timeout: 8e3 }
            );
            if (typeof raw !== "string" || Buffer.byteLength(raw) > 4 * 1024 * 1024)
              throw new Error("invalid_cron_catalog");
            const data = JSON.parse(stripVTControlCharacters(raw).trim());
            if (!Array.isArray(data.jobs) || data.jobs.length > 1e3)
              throw new Error("invalid_cron_catalog");
            snapshot = {
              jobs: normalizeJobs(data.jobs),
              status: data.hasMore || data.total > data.jobs.length ? "partial" : "available",
              observedAt: now()
            };
          } catch {
            snapshot = {
              ...snapshot,
              status: snapshot.observedAt === null ? "unavailable" : "stale"
            };
          }
          return snapshot;
        }).finally(() => {
          pending = null;
          nextCheck = now() + refreshMs;
        });
        return pending;
      }
      function getState() {
        if (now() >= nextCheck && !pending) void refresh();
        return snapshot;
      }
      return { getState, refresh };
    }
    module2.exports = { cronToHuman, getCronJobs, normalizeJobs, createCronHost: createCronHost2 };
  }
});

// src/cerebro.js
var require_cerebro = __commonJS({
  "src/cerebro.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    var { formatTimeAgo } = require_utils();
    function getCerebroTopics2(cerebroDir, options = {}) {
      const { offset = 0, limit = 20, status: filterStatus = "all" } = options;
      const topicsDir = path2.join(cerebroDir, "topics");
      const orphansDir = path2.join(cerebroDir, "orphans");
      const topics = [];
      const result = {
        initialized: false,
        cerebroPath: cerebroDir,
        topics: { active: 0, resolved: 0, parked: 0, total: 0 },
        threads: 0,
        orphans: 0,
        recentTopics: [],
        lastUpdated: null
      };
      try {
        if (!fs2.existsSync(cerebroDir)) {
          return result;
        }
        result.initialized = true;
        let latestModified = null;
        if (!fs2.existsSync(topicsDir)) {
          return result;
        }
        const topicNames = fs2.readdirSync(topicsDir).filter((name) => {
          const topicPath = path2.join(topicsDir, name);
          return fs2.statSync(topicPath).isDirectory() && !name.startsWith("_");
        });
        topicNames.forEach((name) => {
          const topicMdPath = path2.join(topicsDir, name, "topic.md");
          const topicDirPath = path2.join(topicsDir, name);
          let stat;
          let content = "";
          if (fs2.existsSync(topicMdPath)) {
            stat = fs2.statSync(topicMdPath);
            content = fs2.readFileSync(topicMdPath, "utf8");
          } else {
            stat = fs2.statSync(topicDirPath);
          }
          try {
            const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
            let title = name;
            let topicStatus = "active";
            let category = "general";
            let created = null;
            if (frontmatterMatch) {
              const frontmatter = frontmatterMatch[1];
              const titleMatch = frontmatter.match(/title:\s*(.+)/);
              const statusMatch = frontmatter.match(/status:\s*(.+)/);
              const categoryMatch = frontmatter.match(/category:\s*(.+)/);
              const createdMatch = frontmatter.match(/created:\s*(.+)/);
              if (titleMatch) title = titleMatch[1].trim();
              if (statusMatch) topicStatus = statusMatch[1].trim().toLowerCase();
              if (categoryMatch) category = categoryMatch[1].trim();
              if (createdMatch) created = createdMatch[1].trim();
            }
            const threadsDir = path2.join(topicsDir, name, "threads");
            let threadCount = 0;
            if (fs2.existsSync(threadsDir)) {
              threadCount = fs2.readdirSync(threadsDir).filter((f) => f.endsWith(".md") || f.endsWith(".json")).length;
            }
            result.threads += threadCount;
            if (topicStatus === "active") result.topics.active++;
            else if (topicStatus === "resolved") result.topics.resolved++;
            else if (topicStatus === "parked") result.topics.parked++;
            if (!latestModified || stat.mtime > latestModified) {
              latestModified = stat.mtime;
            }
            topics.push({
              name,
              title,
              status: topicStatus,
              category,
              created,
              threads: threadCount,
              lastModified: stat.mtimeMs
            });
          } catch (e) {
            console.error(`Failed to parse topic ${name}:`, e.message);
          }
        });
        result.topics.total = topics.length;
        const statusPriority = { active: 0, resolved: 1, parked: 2 };
        topics.sort((a, b) => {
          const statusDiff = (statusPriority[a.status] || 3) - (statusPriority[b.status] || 3);
          if (statusDiff !== 0) return statusDiff;
          return b.lastModified - a.lastModified;
        });
        let filtered = topics;
        if (filterStatus !== "all") {
          filtered = topics.filter((t) => t.status === filterStatus);
        }
        const paginated = filtered.slice(offset, offset + limit);
        result.recentTopics = paginated.map((t) => ({
          name: t.name,
          title: t.title,
          status: t.status,
          threads: t.threads,
          age: formatTimeAgo(new Date(t.lastModified))
        }));
        if (fs2.existsSync(orphansDir)) {
          try {
            result.orphans = fs2.readdirSync(orphansDir).filter((f) => f.endsWith(".md")).length;
          } catch (e) {
          }
        }
        result.lastUpdated = latestModified ? latestModified.toISOString() : null;
      } catch (e) {
        console.error("Failed to get Cerebro topics:", e.message);
      }
      return result;
    }
    function updateTopicStatus2(cerebroDir, topicId, newStatus) {
      const topicDir = path2.join(cerebroDir, "topics", topicId);
      const topicFile = path2.join(topicDir, "topic.md");
      if (!fs2.existsSync(topicDir)) {
        return { error: `Topic '${topicId}' not found`, code: 404 };
      }
      if (!fs2.existsSync(topicFile)) {
        const content2 = `---
title: ${topicId}
status: ${newStatus}
category: general
created: ${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}
---

# ${topicId}

## Overview
*Topic tracking file.*

## Notes
`;
        fs2.writeFileSync(topicFile, content2, "utf8");
        return {
          topic: {
            id: topicId,
            name: topicId,
            title: topicId,
            status: newStatus
          }
        };
      }
      let content = fs2.readFileSync(topicFile, "utf8");
      let title = topicId;
      const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
      if (frontmatterMatch) {
        let frontmatter = frontmatterMatch[1];
        const titleMatch = frontmatter.match(/title:\s*["']?([^"'\n]+)["']?/i);
        if (titleMatch) title = titleMatch[1];
        if (frontmatter.includes("status:")) {
          frontmatter = frontmatter.replace(
            /status:\s*(active|resolved|parked)/i,
            `status: ${newStatus}`
          );
        } else {
          frontmatter = frontmatter.trim() + `
status: ${newStatus}`;
        }
        content = content.replace(/^---\n[\s\S]*?\n---/, `---
${frontmatter}
---`);
      } else {
        const headerMatch = content.match(/^#\s*(.+)/m);
        if (headerMatch) title = headerMatch[1];
        const frontmatter = `---
title: ${title}
status: ${newStatus}
category: general
created: ${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}
---

`;
        content = frontmatter + content;
      }
      fs2.writeFileSync(topicFile, content, "utf8");
      return {
        topic: {
          id: topicId,
          name: topicId,
          title,
          status: newStatus
        }
      };
    }
    module2.exports = {
      getCerebroTopics: getCerebroTopics2,
      updateTopicStatus: updateTopicStatus2
    };
  }
});

// src/usage-report.js
var require_usage_report = __commonJS({
  "src/usage-report.js"(exports2, module2) {
    var { runOpenClawAsync: runOpenClawAsync2, extractJSON: extractJSON2 } = require_openclaw();
    var TTL = 3e5;
    var MAX_AGE = 9e5;
    var DAY = 864e5;
    function normalizeUsageReport(report, now = Date.now()) {
      if (!report || !Array.isArray(report.daily) || !Number.isFinite(report.updatedAt) || report.updatedAt > now + 6e4)
        throw new Error("Invalid usage report");
      const today = new Date(now).toISOString().slice(0, 10);
      const fields = ["input", "output", "cacheRead", "cacheWrite", "totalCost", "missingCostEntries"];
      const dates = /* @__PURE__ */ new Set();
      for (const row of report.daily) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || dates.has(row.date) || fields.some((k) => !Number.isFinite(row[k]) || row[k] < 0))
          throw new Error("Invalid usage bucket");
        dates.add(row.date);
      }
      const bucket = (days) => {
        const start = new Date(now - (days - 1) * DAY).toISOString().slice(0, 10);
        const rows = report.daily.filter((r) => r.date >= start && r.date <= today);
        const sum = (k) => rows.reduce((n, r) => n + (Number.isFinite(r[k]) ? r[k] : 0), 0);
        const missing = sum("missingCostEntries");
        return {
          input: sum("input"),
          output: sum("output"),
          cacheRead: sum("cacheRead"),
          cacheWrite: sum("cacheWrite"),
          cost: sum("totalCost"),
          missingCostEntries: missing,
          costComplete: missing === 0,
          requests: null,
          inputCost: rows.every((r) => Number.isFinite(r.inputCost)) ? sum("inputCost") : null,
          outputCost: rows.every((r) => Number.isFinite(r.outputCost)) ? sum("outputCost") : null,
          cacheReadCost: rows.every((r) => Number.isFinite(r.cacheReadCost)) ? sum("cacheReadCost") : null,
          cacheWriteCost: rows.every((r) => Number.isFinite(r.cacheWriteCost)) ? sum("cacheWriteCost") : null,
          tokensNoCache: sum("input") + sum("output"),
          tokensWithCache: sum("input") + sum("output") + sum("cacheRead") + sum("cacheWrite")
        };
      };
      const windows = { "24h": bucket(1), "3d": bucket(3), "7d": bucket(7) };
      return {
        ...windows["24h"],
        windows,
        available: true,
        source: "gateway",
        period: "Today (UTC)",
        periodKey: today,
        updatedAt: report.updatedAt,
        refreshing: report.cacheStatus?.status === "refreshing",
        pendingFiles: report.cacheStatus?.pendingFiles || 0
      };
    }
    function createUsageReportCache({ run = runOpenClawAsync2, now = Date.now } = {}) {
      let snapshot = null, pending = null, attemptedAt = null, error = null;
      function refresh() {
        if (pending) return pending;
        if (attemptedAt !== null && now() - attemptedAt < TTL) return Promise.resolve(snapshot);
        attemptedAt = now();
        pending = (async () => {
          try {
            const output = await run([
              "gateway",
              "call",
              "usage.cost",
              "--params",
              JSON.stringify({ days: 7, agentId: "main", mode: "utc" }),
              "--json"
            ]);
            snapshot = normalizeUsageReport(JSON.parse(extractJSON2(output)), now());
            error = null;
          } catch {
            error = "Usage report unavailable";
          } finally {
            pending = null;
          }
          return snapshot;
        })();
        return pending;
      }
      function get() {
        void refresh();
        if (!snapshot) return null;
        const stale = now() - snapshot.updatedAt > MAX_AGE || snapshot.periodKey !== new Date(now()).toISOString().slice(0, 10);
        return { ...snapshot, available: !stale, stale, error };
      }
      return { refresh, get };
    }
    var usageReportCache = createUsageReportCache();
    module2.exports = { normalizeUsageReport, createUsageReportCache, usageReportCache };
  }
});

// src/tokens.js
var require_tokens = __commonJS({
  "src/tokens.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    var { formatNumber, formatTokens } = require_utils();
    var { usageReportCache } = require_usage_report();
    var TOKEN_RATES = {
      input: 15,
      // $15/1M input tokens
      output: 75,
      // $75/1M output tokens
      cacheRead: 1.5,
      // $1.50/1M (90% discount from input)
      cacheWrite: 18.75
      // $18.75/1M (25% premium on input)
    };
    var tokenUsageCache = { data: null, timestamp: 0, refreshing: false };
    var TOKEN_USAGE_CACHE_TTL = 3e5;
    var tokenUsageFileCache = /* @__PURE__ */ new Map();
    var refreshInterval = null;
    function emptyUsageBucket() {
      return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, requests: 0 };
    }
    function addUsageToBucket(bucket, usage) {
      bucket.input += usage.input;
      bucket.output += usage.output;
      bucket.cacheRead += usage.cacheRead;
      bucket.cacheWrite += usage.cacheWrite;
      bucket.cost += usage.cost;
      bucket.requests++;
      bucket.missingCostEntries = (bucket.missingCostEntries || 0) + (usage.costKnown === false ? 1 : 0);
    }
    function collectTokenUsageEvents(content, sevenDaysAgo) {
      const events = [];
      const lines = content.trim().split("\n");
      for (const line of lines) {
        if (!line) continue;
        try {
          const entry = JSON.parse(line);
          const entryTime = entry.timestamp ? new Date(entry.timestamp).getTime() : 0;
          if (entryTime < sevenDaysAgo || !entry.message?.usage) continue;
          const u = entry.message.usage;
          events.push({
            time: entryTime,
            input: u.input || 0,
            output: u.output || 0,
            cacheRead: u.cacheRead || 0,
            cacheWrite: u.cacheWrite || 0,
            cost: Number.isFinite(u.cost?.total) ? u.cost.total : 0,
            costKnown: Number.isFinite(u.cost?.total)
          });
        } catch (e) {
        }
      }
      return events;
    }
    async function refreshTokenUsageAsync2(getOpenClawDir2) {
      if (tokenUsageCache.refreshing) return;
      tokenUsageCache.refreshing = true;
      try {
        const sessionsDir = path2.join(getOpenClawDir2(), "agents", "main", "sessions");
        const files = await fs2.promises.readdir(sessionsDir);
        const jsonlFiles = files.filter((f) => f.endsWith(".jsonl"));
        const now = Date.now();
        const oneDayAgo = now - 24 * 60 * 60 * 1e3;
        const threeDaysAgo = now - 3 * 24 * 60 * 60 * 1e3;
        const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1e3;
        const usage24h = emptyUsageBucket();
        const usage3d = emptyUsageBucket();
        const usage7d = emptyUsageBucket();
        let unreadableFiles = 0;
        const seenFiles = /* @__PURE__ */ new Set();
        const batchSize = 50;
        for (let i = 0; i < jsonlFiles.length; i += batchSize) {
          const batch = jsonlFiles.slice(i, i + batchSize);
          await Promise.all(
            batch.map(async (file) => {
              const filePath = path2.join(sessionsDir, file);
              seenFiles.add(filePath);
              try {
                const stat = await fs2.promises.stat(filePath);
                if (stat.mtimeMs < sevenDaysAgo) {
                  tokenUsageFileCache.delete(filePath);
                  return;
                }
                const cached = tokenUsageFileCache.get(filePath);
                let events = cached?.events;
                if (!cached || cached.mtimeMs !== stat.mtimeMs || cached.size !== stat.size) {
                  const content = await fs2.promises.readFile(filePath, "utf8");
                  events = collectTokenUsageEvents(content, sevenDaysAgo);
                  tokenUsageFileCache.set(filePath, {
                    mtimeMs: stat.mtimeMs,
                    size: stat.size,
                    events
                  });
                }
                for (const event of events) {
                  if (event.time < sevenDaysAgo) continue;
                  if (event.time >= oneDayAgo) addUsageToBucket(usage24h, event);
                  if (event.time >= threeDaysAgo) addUsageToBucket(usage3d, event);
                  addUsageToBucket(usage7d, event);
                }
              } catch (e) {
                unreadableFiles++;
                tokenUsageFileCache.delete(filePath);
              }
            })
          );
          await new Promise((resolve) => setImmediate(resolve));
        }
        for (const filePath of tokenUsageFileCache.keys()) {
          if (!seenFiles.has(filePath)) tokenUsageFileCache.delete(filePath);
        }
        const finalizeBucket = (bucket) => ({
          ...bucket,
          tokensNoCache: bucket.input + bucket.output,
          tokensWithCache: bucket.input + bucket.output + bucket.cacheRead + bucket.cacheWrite
        });
        const result = {
          available: jsonlFiles.length > 0 && unreadableFiles === 0,
          source: "legacy-jsonl",
          period: "24h",
          updatedAt: Date.now(),
          // Primary (24h) for backward compatibility
          ...finalizeBucket(usage24h),
          // All three windows
          windows: {
            "24h": finalizeBucket(usage24h),
            "3d": finalizeBucket(usage3d),
            "7d": finalizeBucket(usage7d)
          }
        };
        tokenUsageCache = { data: result, timestamp: Date.now(), refreshing: false };
        console.log(
          `[Token Usage] Cached: 24h=${usage24h.requests} 3d=${usage3d.requests} 7d=${usage7d.requests} requests`
        );
      } catch (e) {
        console.error("[Token Usage] Refresh error:", e.message);
        tokenUsageCache.refreshing = false;
      }
    }
    function getDailyTokenUsage2(getOpenClawDir2) {
      const modern = usageReportCache.get();
      if (modern) return modern;
      const now = Date.now();
      const isStale = now - tokenUsageCache.timestamp > TOKEN_USAGE_CACHE_TTL;
      if (isStale && !tokenUsageCache.refreshing && getOpenClawDir2) {
        refreshTokenUsageAsync2(getOpenClawDir2);
      }
      const emptyResult = {
        available: false,
        source: "unavailable",
        period: "Usage unavailable",
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        cost: 0,
        requests: 0,
        tokensNoCache: 0,
        tokensWithCache: 0,
        windows: {
          "24h": {
            input: 0,
            output: 0,
            cacheRead: 0,
            cacheWrite: 0,
            cost: 0,
            requests: 0,
            tokensNoCache: 0,
            tokensWithCache: 0
          },
          "3d": {
            input: 0,
            output: 0,
            cacheRead: 0,
            cacheWrite: 0,
            cost: 0,
            requests: 0,
            tokensNoCache: 0,
            tokensWithCache: 0
          },
          "7d": {
            input: 0,
            output: 0,
            cacheRead: 0,
            cacheWrite: 0,
            cost: 0,
            requests: 0,
            tokensNoCache: 0,
            tokensWithCache: 0
          }
        }
      };
      return tokenUsageCache.data ? {
        ...tokenUsageCache.data,
        available: tokenUsageCache.data.available && now - tokenUsageCache.timestamp < 9e5,
        stale: now - tokenUsageCache.timestamp >= 9e5
      } : emptyResult;
    }
    function calculateCostForBucket(bucket, rates = TOKEN_RATES) {
      const inputCost = bucket.input / 1e6 * rates.input;
      const outputCost = bucket.output / 1e6 * rates.output;
      const cacheReadCost = bucket.cacheRead / 1e6 * rates.cacheRead;
      const cacheWriteCost = bucket.cacheWrite / 1e6 * rates.cacheWrite;
      return {
        inputCost,
        outputCost,
        cacheReadCost,
        cacheWriteCost,
        totalCost: inputCost + outputCost + cacheReadCost + cacheWriteCost
      };
    }
    function buildCostBreakdown(usage, topSessions = []) {
      const available = usage?.available === true;
      const missing = usage?.missingCostEntries || 0;
      const costKnown = available && missing === 0 && Number.isFinite(usage.cost);
      const num = (key) => available && Number.isFinite(usage[key]) ? usage[key] : null;
      const windows = {};
      for (const [key, days] of [
        ["24h", 1],
        ["3d", 3],
        ["7d", 7]
      ]) {
        const bucket = usage?.windows?.[key];
        const complete = available && bucket && !(bucket.missingCostEntries > 0) && Number.isFinite(bucket.cost);
        windows[key] = {
          label: key === "24h" ? usage?.period : `${days}-day average`,
          totalCost: complete ? bucket.cost : null,
          dailyAvg: complete ? bucket.cost / days : null,
          recordedCost: available && Number.isFinite(bucket?.cost) ? bucket.cost : null,
          missingCostEntries: available ? bucket?.missingCostEntries ?? null : null
        };
      }
      return {
        status: available ? missing ? "partial" : "available" : "unavailable",
        period: usage?.period || "Usage unavailable",
        source: usage?.source || "unavailable",
        updatedAt: usage?.updatedAt || null,
        refreshing: usage?.refreshing || false,
        stale: usage?.stale || false,
        missingCostEntries: missing,
        inputTokens: num("input"),
        outputTokens: num("output"),
        cacheRead: num("cacheRead"),
        cacheWrite: num("cacheWrite"),
        requests: num("requests"),
        totalCost: costKnown ? usage.cost : null,
        recordedCost: num("cost"),
        calculation: {
          inputCost: costKnown ? num("inputCost") : null,
          outputCost: costKnown ? num("outputCost") : null,
          cacheReadCost: costKnown ? num("cacheReadCost") : null,
          cacheWriteCost: costKnown ? num("cacheWriteCost") : null
        },
        pricingBasis: "Recorded per-model API-equivalent costs from OpenClaw; not subscription charges.",
        savingsReason: "Subscription savings are not inferred from usage or account quota.",
        windows,
        topSessions,
        topSessionsScope: "Current sessions \u2014 lifetime token totals, not this reporting window."
      };
    }
    function getCostBreakdown2(config, getSessions, getOpenClawDir2) {
      return buildCostBreakdown(
        getDailyTokenUsage2(getOpenClawDir2),
        getTopSessionsByTokens(5, getSessions)
      );
    }
    function getTopSessionsByTokens(limit = 5, getSessions) {
      try {
        const sessions2 = getSessions({ limit: null });
        return sessions2.filter((s) => s.tokens > 0).sort((a, b) => b.tokens - a.tokens).slice(0, limit).map((s) => ({
          label: s.label,
          channelId: s.channelId || null,
          channelNameStatus: s.channelNameStatus || null,
          tokens: s.tokens,
          channel: s.channel,
          active: s.active
        }));
      } catch (e) {
        console.error("[TopSessions] Error:", e.message);
        return [];
      }
    }
    function getTokenStats2(sessions2, capacity) {
      let activeMainCount = capacity?.main?.active ?? 0;
      let activeSubagentCount = capacity?.subagent?.active ?? 0;
      let activeCount = activeMainCount + activeSubagentCount;
      let mainLimit = capacity?.main?.max ?? 12;
      let subagentLimit = capacity?.subagent?.max ?? 24;
      if (!capacity && sessions2 && sessions2.length > 0) {
        activeCount = 0;
        activeMainCount = 0;
        activeSubagentCount = 0;
        sessions2.forEach((s) => {
          if (s.active) {
            activeCount++;
            if (s.key && s.key.includes(":subagent:")) {
              activeSubagentCount++;
            } else {
              activeMainCount++;
            }
          }
        });
      }
      const usage = getDailyTokenUsage2();
      const report = buildCostBreakdown(usage);
      const known = usage?.available === true;
      const total = known ? usage.input + usage.output : null;
      const money = (value) => Number.isFinite(value) ? `$${formatNumber(value)}` : "N/A";
      return {
        total: known ? formatTokens(total) : "N/A",
        input: known ? formatTokens(usage.input) : "N/A",
        output: known ? formatTokens(usage.output) : "N/A",
        cacheRead: known ? formatTokens(usage.cacheRead) : "N/A",
        cacheWrite: known ? formatTokens(usage.cacheWrite) : "N/A",
        requests: known ? usage.requests : null,
        activeCount,
        activeMainCount,
        activeSubagentCount,
        mainLimit,
        subagentLimit,
        estCost: money(report.totalCost),
        recordedCost: Number.isFinite(report.recordedCost) ? money(report.recordedCost) : null,
        missingCostEntries: report.missingCostEntries,
        costWindows: report.windows,
        costPeriod: report.period,
        costStatus: report.status,
        costRefreshing: report.refreshing,
        planCost: "N/A",
        planName: "Plan not inferred",
        estSavings: null,
        savingsPercent: 0,
        estMonthlyCost: "N/A",
        savingsWindows: Object.fromEntries(
          Object.entries(report.windows).map(([key, w]) => [
            key === "24h" ? key : key + "ma",
            {
              label: w.label,
              estCost: money(w.dailyAvg),
              estMonthlyCost: "N/A",
              estSavings: null,
              savingsPercent: 0
            }
          ])
        ),
        avgTokensPerSession: "N/A",
        avgCostPerSession: "N/A",
        sessionCount: sessions2?.length || 0
      };
    }
    function startTokenUsageRefresh2(getOpenClawDir2) {
      void usageReportCache.refresh();
      refreshTokenUsageAsync2(getOpenClawDir2);
      if (refreshInterval) {
        clearInterval(refreshInterval);
      }
      refreshInterval = setInterval(() => {
        refreshTokenUsageAsync2(getOpenClawDir2);
      }, TOKEN_USAGE_CACHE_TTL);
      return refreshInterval;
    }
    module2.exports = {
      TOKEN_RATES,
      emptyUsageBucket,
      collectTokenUsageEvents,
      refreshTokenUsageAsync: refreshTokenUsageAsync2,
      getDailyTokenUsage: getDailyTokenUsage2,
      calculateCostForBucket,
      getCostBreakdown: getCostBreakdown2,
      buildCostBreakdown,
      getTopSessionsByTokens,
      getTokenStats: getTokenStats2,
      startTokenUsageRefresh: startTokenUsageRefresh2
    };
  }
});

// src/llm-usage.js
var require_llm_usage = __commonJS({
  "src/llm-usage.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    var { execFile } = require("child_process");
    var { getSafeEnv } = require_openclaw();
    var llmUsageCache = { data: null, timestamp: 0, refreshing: false, lastAttempt: 0 };
    var LLM_CACHE_TTL_MS = 6e4;
    var MAX_USAGE_AGE_MS = 2 * LLM_CACHE_TTL_MS;
    function refreshLlmUsageAsync() {
      if (llmUsageCache.refreshing || Date.now() - llmUsageCache.lastAttempt < LLM_CACHE_TTL_MS) return;
      llmUsageCache.refreshing = true;
      llmUsageCache.lastAttempt = Date.now();
      const profile = process.env.OPENCLAW_PROFILE || "";
      const args2 = profile ? ["--profile", profile, "status", "--usage", "--json"] : ["status", "--usage", "--json"];
      execFile(
        "openclaw",
        args2,
        { encoding: "utf8", timeout: 2e4, env: getSafeEnv() },
        (err, stdout) => {
          llmUsageCache.refreshing = false;
          if (err) {
            console.error("[LLM Usage] Async refresh failed:", err.message);
            return;
          }
          try {
            const jsonStart = stdout.indexOf("{");
            const jsonStr = jsonStart >= 0 ? stdout.slice(jsonStart) : stdout;
            const parsed = JSON.parse(jsonStr);
            if (parsed.usage) {
              const result = transformLiveUsageData(parsed.usage);
              llmUsageCache.data = result;
              llmUsageCache.timestamp = Date.now();
              console.log("[LLM Usage] Cache refreshed");
            }
          } catch (e) {
            console.error("[LLM Usage] Parse error:", e.message);
          }
        }
      );
    }
    function validPercent(value) {
      return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value) : null;
    }
    function applyUsageFreshness(data, now = Date.now()) {
      const observedAt = Date.parse(data.timestamp);
      const stale = !Number.isFinite(observedAt) || observedAt > now + 6e4 || now - observedAt > MAX_USAGE_AGE_MS;
      if (!stale) return { ...data, stale: false };
      return {
        ...data,
        stale: true,
        codex: {
          ...data.codex,
          status: "stale",
          windows: (data.codex?.windows || []).map((window) => ({ ...window, usedPercent: null })),
          usage5hPct: null,
          usageDayPct: null,
          usageWeekPct: null,
          tasksToday: null
        }
      };
    }
    function transformLiveUsageData(usage) {
      const anthropic = usage.providers?.find((p) => p.provider === "anthropic");
      const codexProvider = usage.providers?.find((p) => p.provider === "openai-codex");
      const openai = usage.providers?.find((p) => p.provider === "openai") || codexProvider;
      const timestamp = usage.updatedAt ? new Date(usage.updatedAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString();
      const windows = (openai?.error ? [] : openai?.windows || []).map((window) => ({
        label: String(window.label || "Usage"),
        usedPercent: validPercent(window.usedPercent),
        resetAt: Number.isFinite(window.resetAt) ? window.resetAt : null
      }));
      const codex = {
        provider: openai?.provider || null,
        plan: typeof openai?.plan === "string" ? openai.plan : null,
        status: openai?.error ? "error" : windows.some((w) => w.usedPercent !== null) ? "available" : "unavailable",
        error: openai?.error || null,
        windows,
        lastSynced: timestamp,
        sessionsToday: null,
        tasksToday: null,
        usage5hPct: windows.find((w) => w.label === "5h")?.usedPercent ?? null,
        usageDayPct: windows.find((w) => w.label === "Day")?.usedPercent ?? null,
        usageWeekPct: windows.find((w) => w.label === "Week")?.usedPercent ?? null
      };
      if (anthropic?.error) {
        return {
          timestamp,
          source: "error",
          error: anthropic.error,
          errorType: anthropic.error.includes("403") ? "auth" : "unknown",
          claude: {
            session: { usedPct: null, remainingPct: null, resetsIn: null, error: anthropic.error },
            weekly: { usedPct: null, remainingPct: null, resets: null, error: anthropic.error },
            sonnet: { usedPct: null, remainingPct: null, resets: null, error: anthropic.error },
            lastSynced: null
          },
          codex,
          routing: {
            total: 0,
            claudeTasks: 0,
            codexTasks: 0,
            claudePct: 0,
            codexPct: 0,
            codexFloor: 20
          }
        };
      }
      const session5h = anthropic?.windows?.find((w) => w.label === "5h");
      const weekAll = anthropic?.windows?.find((w) => w.label === "Week");
      const sonnetWeek = anthropic?.windows?.find((w) => w.label === "Sonnet");
      const formatReset = (resetAt) => {
        if (!resetAt) return "?";
        const diff = resetAt - Date.now();
        if (diff < 0) return "now";
        if (diff < 36e5) return Math.round(diff / 6e4) + "m";
        if (diff < 864e5) return Math.round(diff / 36e5) + "h";
        return Math.round(diff / 864e5) + "d";
      };
      return {
        timestamp,
        source: "live",
        claude: {
          session: {
            usedPct: validPercent(session5h?.usedPercent),
            remainingPct: validPercent(session5h?.usedPercent) === null ? null : 100 - validPercent(session5h?.usedPercent),
            resetsIn: formatReset(session5h?.resetAt)
          },
          weekly: {
            usedPct: validPercent(weekAll?.usedPercent),
            remainingPct: validPercent(weekAll?.usedPercent) === null ? null : 100 - validPercent(weekAll?.usedPercent),
            resets: formatReset(weekAll?.resetAt)
          },
          sonnet: {
            usedPct: validPercent(sonnetWeek?.usedPercent),
            remainingPct: validPercent(sonnetWeek?.usedPercent) === null ? null : 100 - validPercent(sonnetWeek?.usedPercent),
            resets: formatReset(sonnetWeek?.resetAt)
          },
          lastSynced: (/* @__PURE__ */ new Date()).toISOString()
        },
        codex,
        routing: { total: 0, claudeTasks: 0, codexTasks: 0, claudePct: 0, codexPct: 0, codexFloor: 20 }
      };
    }
    function getLlmUsage2(statePath) {
      const now = Date.now();
      if (!llmUsageCache.data || now - llmUsageCache.timestamp > LLM_CACHE_TTL_MS) {
        refreshLlmUsageAsync();
      }
      if (llmUsageCache.data) {
        return applyUsageFreshness(llmUsageCache.data);
      }
      const stateFile = path2.join(statePath, "llm-routing.json");
      try {
        if (fs2.existsSync(stateFile)) {
          const data = JSON.parse(fs2.readFileSync(stateFile, "utf8"));
          const sessionValid = data.claude?.session?.resets_in && data.claude.session.resets_in !== "unknown";
          const weeklyValid = data.claude?.weekly_all_models?.resets && data.claude.weekly_all_models.resets !== "unknown";
          if (sessionValid || weeklyValid) {
            return {
              timestamp: (/* @__PURE__ */ new Date()).toISOString(),
              source: "file",
              claude: {
                session: {
                  usedPct: Math.round((data.claude?.session?.used_pct || 0) * 100),
                  remainingPct: Math.round((data.claude?.session?.remaining_pct || 1) * 100),
                  resetsIn: data.claude?.session?.resets_in || "?"
                },
                weekly: {
                  usedPct: Math.round((data.claude?.weekly_all_models?.used_pct || 0) * 100),
                  remainingPct: Math.round((data.claude?.weekly_all_models?.remaining_pct || 1) * 100),
                  resets: data.claude?.weekly_all_models?.resets || "?"
                },
                sonnet: {
                  usedPct: Math.round((data.claude?.weekly_sonnet?.used_pct || 0) * 100),
                  remainingPct: Math.round((data.claude?.weekly_sonnet?.remaining_pct || 1) * 100),
                  resets: data.claude?.weekly_sonnet?.resets || "?"
                },
                lastSynced: data.claude?.last_synced || null
              },
              codex: {
                status: "unavailable",
                plan: null,
                windows: [],
                lastSynced: null,
                sessionsToday: null,
                tasksToday: null,
                usage5hPct: null,
                usageDayPct: null,
                usageWeekPct: null
              },
              routing: {
                total: data.routing?.total_tasks || 0,
                claudeTasks: data.routing?.claude_tasks || 0,
                codexTasks: data.routing?.codex_tasks || 0,
                claudePct: data.routing?.total_tasks > 0 ? Math.round(data.routing.claude_tasks / data.routing.total_tasks * 100) : 0,
                codexPct: data.routing?.total_tasks > 0 ? Math.round(data.routing.codex_tasks / data.routing.total_tasks * 100) : 0,
                codexFloor: Math.round((data.routing?.codex_floor_pct || 0.2) * 100)
              }
            };
          }
        }
      } catch (e) {
        console.error("[LLM Usage] File fallback failed:", e.message);
      }
      return {
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        source: "error",
        error: "Usage data unavailable",
        errorType: "unavailable",
        claude: {
          session: {
            usedPct: null,
            remainingPct: null,
            resetsIn: null,
            error: "Usage data unavailable"
          },
          weekly: { usedPct: null, remainingPct: null, resets: null, error: "Usage data unavailable" },
          sonnet: { usedPct: null, remainingPct: null, resets: null, error: "Usage data unavailable" },
          lastSynced: null
        },
        codex: {
          status: "unavailable",
          plan: null,
          windows: [],
          lastSynced: null,
          sessionsToday: null,
          tasksToday: null,
          usage5hPct: null,
          usageDayPct: null,
          usageWeekPct: null
        },
        routing: { total: 0, claudeTasks: 0, codexTasks: 0, claudePct: 0, codexPct: 0, codexFloor: 20 }
      };
    }
    function getRoutingStats2(skillsPath, statePath, hours = 24) {
      const safeHours = parseInt(hours, 10) || 24;
      try {
        const { execFileSync } = require("child_process");
        const skillDir = path2.join(skillsPath, "llm_routing");
        const output = execFileSync(
          "python",
          ["-m", "llm_routing", "stats", "--hours", String(safeHours), "--json"],
          {
            encoding: "utf8",
            timeout: 1e4,
            cwd: skillDir,
            env: getSafeEnv()
          }
        );
        return JSON.parse(output);
      } catch (e) {
        try {
          const logFile = path2.join(statePath, "routing-log.jsonl");
          if (!fs2.existsSync(logFile)) {
            return { total_requests: 0, by_model: {}, by_task_type: {} };
          }
          const cutoff = Date.now() - hours * 3600 * 1e3;
          const lines = fs2.readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean);
          const stats = {
            total_requests: 0,
            by_model: {},
            by_task_type: {},
            escalations: 0,
            avg_latency_ms: 0,
            success_rate: 0
          };
          let latencies = [];
          let successes = 0;
          for (const line of lines) {
            try {
              const entry = JSON.parse(line);
              const ts = new Date(entry.timestamp).getTime();
              if (ts < cutoff) continue;
              stats.total_requests++;
              const model = entry.selected_model || "unknown";
              stats.by_model[model] = (stats.by_model[model] || 0) + 1;
              const tt = entry.task_type || "unknown";
              stats.by_task_type[tt] = (stats.by_task_type[tt] || 0) + 1;
              if (entry.escalation_reason) stats.escalations++;
              if (entry.latency_ms) latencies.push(entry.latency_ms);
              if (entry.success === true) successes++;
            } catch {
            }
          }
          if (latencies.length > 0) {
            stats.avg_latency_ms = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
          }
          if (stats.total_requests > 0) {
            stats.success_rate = Math.round(successes / stats.total_requests * 100);
          }
          return stats;
        } catch (e2) {
          console.error("Failed to read routing stats:", e2.message);
          return { error: e2.message };
        }
      }
    }
    function startLlmUsageRefresh2() {
      setTimeout(() => refreshLlmUsageAsync(), 1e3);
      setInterval(() => refreshLlmUsageAsync(), LLM_CACHE_TTL_MS);
    }
    module2.exports = {
      applyUsageFreshness,
      refreshLlmUsageAsync,
      transformLiveUsageData,
      getLlmUsage: getLlmUsage2,
      getRoutingStats: getRoutingStats2,
      startLlmUsageRefresh: startLlmUsageRefresh2
    };
  }
});

// src/actions.js
var require_actions = __commonJS({
  "src/actions.js"(exports2, module2) {
    var { SESSION_LIST_COMMAND } = require_openclaw();
    var ALLOWED_ACTIONS = /* @__PURE__ */ new Set([
      "gateway-status",
      "gateway-restart",
      "sessions-list",
      "cron-list",
      "health-check",
      "clear-stale-sessions"
    ]);
    function executeAction2(action, deps) {
      const { runOpenClaw: runOpenClaw2, extractJSON: extractJSON2, PORT: PORT2 } = deps;
      const results = { success: false, action, output: "", error: null };
      if (!ALLOWED_ACTIONS.has(action)) {
        results.error = `Unknown action: ${action}`;
        return results;
      }
      try {
        switch (action) {
          case "gateway-status":
            results.output = runOpenClaw2("gateway status 2>&1") || "Unknown";
            results.success = true;
            break;
          case "gateway-restart":
            results.output = "To restart gateway, run: openclaw gateway restart";
            results.success = true;
            results.note = "Dashboard cannot restart gateway for safety";
            break;
          case "sessions-list":
            results.output = runOpenClaw2(SESSION_LIST_COMMAND) || "No sessions";
            results.success = true;
            break;
          case "cron-list":
            results.output = runOpenClaw2("cron list 2>&1") || "No cron jobs";
            results.success = true;
            break;
          case "health-check": {
            const gateway = runOpenClaw2("gateway status 2>&1");
            const sessions2 = runOpenClaw2(`${SESSION_LIST_COMMAND} --json`);
            let sessionCount = 0;
            try {
              const data = JSON.parse(sessions2);
              sessionCount = data.sessions?.length || 0;
            } catch (e) {
            }
            results.output = [
              `Gateway: ${gateway?.includes("running") ? "OK Running" : "NOT Running"}`,
              `Sessions: ${sessionCount}`,
              `Dashboard: OK Running on port ${PORT2}`
            ].join("\n");
            results.success = true;
            break;
          }
          case "clear-stale-sessions": {
            const staleOutput = runOpenClaw2(`${SESSION_LIST_COMMAND} --json`);
            let staleCount = 0;
            try {
              const staleJson = extractJSON2(staleOutput);
              if (staleJson) {
                const data = JSON.parse(staleJson);
                staleCount = (data.sessions || []).filter((s) => s.ageMs > 24 * 60 * 60 * 1e3).length;
              }
            } catch (e) {
            }
            results.output = `Found ${staleCount} stale sessions (>24h old).
To clean: openclaw sessions prune`;
            results.success = true;
            break;
          }
        }
      } catch (e) {
        results.error = e.message;
      }
      return results;
    }
    module2.exports = { executeAction: executeAction2, ALLOWED_ACTIONS };
  }
});

// src/data.js
var require_data = __commonJS({
  "src/data.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    function migrateDataDir2(dataDir, legacyDataDir) {
      try {
        if (!fs2.existsSync(legacyDataDir)) return;
        if (!fs2.existsSync(dataDir)) {
          fs2.mkdirSync(dataDir, { recursive: true });
        }
        const legacyFiles = fs2.readdirSync(legacyDataDir);
        if (legacyFiles.length === 0) return;
        let migrated = 0;
        for (const file of legacyFiles) {
          const srcPath = path2.join(legacyDataDir, file);
          const destPath = path2.join(dataDir, file);
          if (fs2.existsSync(destPath)) continue;
          const stat = fs2.statSync(srcPath);
          if (stat.isFile()) {
            fs2.copyFileSync(srcPath, destPath);
            migrated++;
            console.log(`[Migration] Copied ${file} to profile-aware data dir`);
          }
        }
        if (migrated > 0) {
          console.log(`[Migration] Migrated ${migrated} file(s) to ${dataDir}`);
          console.log(`[Migration] Legacy data preserved at ${legacyDataDir}`);
        }
      } catch (e) {
        console.error("[Migration] Failed to migrate data:", e.message);
      }
    }
    module2.exports = { migrateDataDir: migrateDataDir2 };
  }
});

// src/state.js
var require_state = __commonJS({
  "src/state.js"(exports2, module2) {
    var { SESSION_LIST_COMMAND } = require_openclaw();
    var fs2 = require("fs");
    var os = require("os");
    var path2 = require("path");
    var { execFileSync } = require("child_process");
    var { formatBytes, formatTimeAgo } = require_utils();
    function createStateModule2(deps) {
      const legacyExtensions = { schemaVersion: 1, mode: "legacy", items: [] };
      const {
        CONFIG: CONFIG2,
        getOpenClawDir: getOpenClawDir2,
        getSessions,
        getSystemVitals: getSystemVitals2,
        getCronJobs,
        getCronStatus = () => "available",
        loadOperators: loadOperators2,
        calculateOperatorStats: calculateOperatorStats2,
        getLlmUsage: getLlmUsage2,
        getDailyTokenUsage: getDailyTokenUsage2,
        getTokenStats: getTokenStats2,
        getCerebroTopics: getCerebroTopics2,
        runOpenClaw: runOpenClaw2,
        extractJSON: extractJSON2,
        readTranscript,
        getIntelStats,
        getPipelineStats,
        getMonetizationStats,
        getExtensions = () => legacyExtensions
      } = deps;
      const PATHS2 = CONFIG2.paths;
      let cachedState = null;
      let lastStateUpdate = 0;
      const STATE_CACHE_TTL = 3e4;
      let stateRefreshInterval = null;
      function getSystemStatus() {
        const hostname = os.hostname();
        let uptime = "\u2014";
        try {
          const uptimeRaw = execFileSync("uptime", [], { encoding: "utf8" });
          const match = uptimeRaw.match(/up\s+([^,]+)/);
          if (match) uptime = match[1].trim();
        } catch (e) {
        }
        let gateway = "Unknown";
        try {
          const status = runOpenClaw2("gateway status 2>/dev/null");
          if (status && status.includes("running")) {
            gateway = "Running";
          } else if (status && status.includes("stopped")) {
            gateway = "Stopped";
          }
        } catch (e) {
        }
        return {
          hostname,
          gateway,
          model: "claude-opus-4-5",
          uptime
        };
      }
      function getRecentActivity() {
        const activities = [];
        const today = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
        const memoryFile = path2.join(PATHS2.memory, `${today}.md`);
        try {
          if (fs2.existsSync(memoryFile)) {
            const content = fs2.readFileSync(memoryFile, "utf8");
            const lines = content.split("\n").filter((l) => l.startsWith("- "));
            lines.slice(-5).forEach((line) => {
              const text = line.replace(/^- /, "").slice(0, 80);
              activities.push({
                icon: text.includes("\u2705") ? "\u2705" : text.includes("\u274C") ? "\u274C" : "\u{1F4DD}",
                text: text.replace(/[\u2705\u274C\uD83D\uDCDD\uD83D\uDD27]/g, "").trim(),
                time: today
              });
            });
          }
        } catch (e) {
          console.error("Failed to read activity:", e.message);
        }
        return activities.reverse();
      }
      function countActiveSessionsForCapacity(result, sessions2) {
        const fiveMinMs = 5 * 60 * 1e3;
        for (const s of sessions2) {
          const ageMs = typeof s.ageMs === "number" ? s.ageMs : (s.minutesAgo || 0) * 60 * 1e3;
          if (ageMs > fiveMinMs) continue;
          const key = s.key || s.sessionKey || "";
          if (key.includes(":subagent:") || key.includes(":cron:")) {
            result.subagent.active++;
          } else {
            result.main.active++;
          }
        }
        return result;
      }
      function getCapacity(preloadedSessions = null) {
        const result = {
          main: { active: 0, max: 12 },
          subagent: { active: 0, max: 24 }
        };
        const openclawDir = getOpenClawDir2();
        try {
          const configPath = path2.join(openclawDir, "openclaw.json");
          if (fs2.existsSync(configPath)) {
            const config = JSON.parse(fs2.readFileSync(configPath, "utf8"));
            if (config?.agents?.defaults?.maxConcurrent) {
              result.main.max = config.agents.defaults.maxConcurrent;
            }
            if (config?.agents?.defaults?.subagents?.maxConcurrent) {
              result.subagent.max = config.agents.defaults.subagents.maxConcurrent;
            }
          }
        } catch (e) {
        }
        if (Array.isArray(preloadedSessions)) {
          return countActiveSessionsForCapacity(result, preloadedSessions);
        }
        try {
          const output = runOpenClaw2(`${SESSION_LIST_COMMAND} --json`);
          const jsonStr = extractJSON2(output);
          if (jsonStr) {
            const data = JSON.parse(jsonStr);
            return countActiveSessionsForCapacity(result, data.sessions || []);
          }
        } catch (e) {
          console.error("Failed to get capacity from sessions, falling back to filesystem:", e.message);
        }
        try {
          const sessionsDir = path2.join(openclawDir, "agents", "main", "sessions");
          if (fs2.existsSync(sessionsDir)) {
            const fiveMinAgo = Date.now() - 5 * 60 * 1e3;
            const files = fs2.readdirSync(sessionsDir).filter((f) => f.endsWith(".jsonl"));
            let mainActive = 0;
            let subActive = 0;
            for (const file of files) {
              try {
                const filePath = path2.join(sessionsDir, file);
                const stat = fs2.statSync(filePath);
                if (stat.mtimeMs < fiveMinAgo) continue;
                let isSubagent = false;
                try {
                  const fd = fs2.openSync(filePath, "r");
                  const buffer = Buffer.alloc(512);
                  fs2.readSync(fd, buffer, 0, 512, 0);
                  fs2.closeSync(fd);
                  const firstLine = buffer.toString("utf8").split("\n")[0];
                  const parsed = JSON.parse(firstLine);
                  const key = parsed.key || parsed.id || "";
                  isSubagent = key.includes(":subagent:") || key.includes(":cron:");
                } catch (parseErr) {
                  isSubagent = file.includes("subagent");
                }
                if (isSubagent) {
                  subActive++;
                } else {
                  mainActive++;
                }
              } catch (e) {
              }
            }
            result.main.active = mainActive;
            result.subagent.active = subActive;
          }
        } catch (e) {
          console.error("Failed to count active sessions from filesystem:", e.message);
        }
        return result;
      }
      function getMemoryStats() {
        const memoryDir = PATHS2.memory;
        const memoryFile = path2.join(PATHS2.workspace, "MEMORY.md");
        const stats = {
          totalFiles: 0,
          totalSize: 0,
          totalSizeFormatted: "0 B",
          memoryMdSize: 0,
          memoryMdSizeFormatted: "0 B",
          memoryMdLines: 0,
          recentFiles: [],
          oldestFile: null,
          newestFile: null
        };
        try {
          const collectMemoryFiles = (dir, baseDir) => {
            const entries = fs2.readdirSync(dir, { withFileTypes: true });
            const files = [];
            for (const entry of entries) {
              const entryPath = path2.join(dir, entry.name);
              if (entry.isDirectory()) {
                files.push(...collectMemoryFiles(entryPath, baseDir));
              } else if (entry.isFile() && (entry.name.endsWith(".md") || entry.name.endsWith(".json"))) {
                const stat = fs2.statSync(entryPath);
                const relativePath = path2.relative(baseDir, entryPath);
                files.push({
                  name: relativePath,
                  size: stat.size,
                  sizeFormatted: formatBytes(stat.size),
                  modified: stat.mtime
                });
              }
            }
            return files;
          };
          if (fs2.existsSync(memoryFile)) {
            const memStat = fs2.statSync(memoryFile);
            stats.memoryMdSize = memStat.size;
            stats.memoryMdSizeFormatted = formatBytes(memStat.size);
            const content = fs2.readFileSync(memoryFile, "utf8");
            stats.memoryMdLines = content.split("\n").length;
            stats.totalSize += memStat.size;
            stats.totalFiles++;
          }
          if (fs2.existsSync(memoryDir)) {
            const files = collectMemoryFiles(memoryDir, memoryDir).sort(
              (a, b) => b.modified - a.modified
            );
            stats.totalFiles += files.length;
            files.forEach((f) => stats.totalSize += f.size);
            stats.recentFiles = files.slice(0, 5).map((f) => ({
              name: f.name,
              sizeFormatted: f.sizeFormatted,
              age: formatTimeAgo(f.modified)
            }));
            if (files.length > 0) {
              stats.newestFile = files[0].name;
              stats.oldestFile = files[files.length - 1].name;
            }
          }
          stats.totalSizeFormatted = formatBytes(stats.totalSize);
        } catch (e) {
          console.error("Failed to get memory stats:", e.message);
        }
        return stats;
      }
      function getData() {
        const allSessions = getSessions({ limit: null });
        const pageSize = 20;
        const displaySessions = allSessions.slice(0, pageSize);
        const tokenStats = getTokenStats2(allSessions);
        const capacity = getCapacity();
        const memory = getMemoryStats();
        const statusCounts = {
          all: allSessions.length,
          live: allSessions.filter((s) => s.active).length,
          recent: allSessions.filter((s) => !s.active && s.recentlyActive).length,
          idle: allSessions.filter((s) => !s.active && !s.recentlyActive).length
        };
        const totalPages = Math.ceil(allSessions.length / pageSize);
        return {
          sessions: displaySessions,
          tokenStats,
          capacity,
          memory,
          pagination: {
            page: 1,
            pageSize,
            total: allSessions.length,
            totalPages,
            hasPrev: false,
            hasNext: totalPages > 1
          },
          statusCounts
        };
      }
      function getFullState() {
        const now = Date.now();
        const extensions = getExtensions();
        if (cachedState && cachedState.extensions.mode === extensions.mode && now - lastStateUpdate < STATE_CACHE_TTL) {
          if (cachedState.extensions !== extensions) cachedState = { ...cachedState, extensions };
          return cachedState;
        }
        let sessions2 = [];
        let tokenStats = {};
        let statusCounts = { all: 0, live: 0, recent: 0, idle: 0 };
        let vitals = {};
        let capacity = {};
        let operators = { operators: [], roles: {} };
        let llmUsage = {};
        let cron = [];
        let memory = {};
        let cerebro = {};
        let subagents = [];
        let intel = {};
        let pipeline = {};
        let monetization = {};
        let allSessions = [];
        let totalSessionCount = 0;
        try {
          allSessions = getSessions({ limit: null });
          totalSessionCount = allSessions.length;
          sessions2 = allSessions.slice(0, 20);
        } catch (e) {
          console.error("[State] sessions:", e.message);
        }
        try {
          vitals = getSystemVitals2();
        } catch (e) {
          console.error("[State] vitals:", e.message);
        }
        try {
          capacity = getCapacity(allSessions);
        } catch (e) {
          console.error("[State] capacity:", e.message);
        }
        try {
          tokenStats = getTokenStats2(allSessions, capacity, CONFIG2);
        } catch (e) {
          console.error("[State] tokenStats:", e.message);
        }
        try {
          const liveSessions = allSessions.filter((s) => s.active);
          const recentSessions = allSessions.filter((s) => !s.active && s.recentlyActive);
          const idleSessions = allSessions.filter((s) => !s.active && !s.recentlyActive);
          statusCounts = {
            all: totalSessionCount,
            live: liveSessions.length,
            recent: recentSessions.length,
            idle: idleSessions.length
          };
        } catch (e) {
          console.error("[State] statusCounts:", e.message);
        }
        try {
          const operatorData = loadOperators2();
          operators = calculateOperatorStats2(operatorData, allSessions);
        } catch (e) {
          console.error("[State] operators:", e.message);
        }
        try {
          llmUsage = getLlmUsage2();
        } catch (e) {
          console.error("[State] llmUsage:", e.message);
        }
        try {
          cron = getCronJobs();
        } catch (e) {
          console.error("[State] cron:", e.message);
        }
        try {
          memory = getMemoryStats();
        } catch (e) {
          console.error("[State] memory:", e.message);
        }
        try {
          cerebro = getCerebroTopics2();
        } catch (e) {
          console.error("[State] cerebro:", e.message);
        }
        try {
          const retentionHours = parseInt(process.env.SUBAGENT_RETENTION_HOURS || "12", 10);
          const retentionMs = retentionHours * 60 * 60 * 1e3;
          subagents = allSessions.filter((s) => s.sessionKey && s.sessionKey.includes(":subagent:")).filter((s) => (s.minutesAgo || 0) * 6e4 < retentionMs).map((s) => {
            const match = s.sessionKey.match(/:subagent:([a-f0-9-]+)$/);
            const subagentId = match ? match[1] : s.sessionId;
            return {
              id: subagentId,
              shortId: subagentId.slice(0, 8),
              task: s.label || s.displayName || "Sub-agent task",
              tokens: s.tokens || 0,
              ageMs: (s.minutesAgo || 0) * 6e4,
              active: s.active,
              recentlyActive: s.recentlyActive
            };
          });
        } catch (e) {
          console.error("[State] subagents:", e.message);
        }
        if (extensions.mode === "legacy") {
          try {
            intel = getIntelStats();
          } catch (e) {
            console.error("[State] intel:", e.message);
          }
          try {
            pipeline = getPipelineStats();
          } catch (e) {
            console.error("[State] pipeline:", e.message);
          }
          try {
            monetization = getMonetizationStats();
          } catch (e) {
            console.error("[State] monetization:", e.message);
          }
        }
        cachedState = {
          vitals,
          sessions: sessions2,
          tokenStats,
          statusCounts,
          capacity,
          operators,
          llmUsage,
          cron,
          cronStatus: getCronStatus(),
          memory,
          cerebro,
          subagents,
          ...extensions.mode === "legacy" ? { intel, pipeline, monetization } : {},
          extensions,
          pagination: {
            page: 1,
            pageSize: 20,
            total: totalSessionCount,
            totalPages: Math.max(1, Math.ceil(totalSessionCount / 20)),
            hasPrev: false,
            hasNext: totalSessionCount > 20
          },
          timestamp: now
        };
        lastStateUpdate = now;
        return cachedState;
      }
      function refreshState() {
        lastStateUpdate = 0;
        return getFullState();
      }
      function startStateRefresh(broadcastSSE2, intervalMs = 3e4) {
        if (stateRefreshInterval) return;
        stateRefreshInterval = setInterval(() => {
          try {
            const newState = refreshState();
            broadcastSSE2("update", newState);
          } catch (e) {
            console.error("[State] Refresh error:", e.message);
          }
        }, intervalMs);
        console.log(`[State] Background refresh started (${intervalMs}ms interval)`);
      }
      function stopStateRefresh() {
        if (stateRefreshInterval) {
          clearInterval(stateRefreshInterval);
          stateRefreshInterval = null;
          console.log("[State] Background refresh stopped");
        }
      }
      function getSubagentStatus() {
        const subagents = [];
        try {
          const output = runOpenClaw2(`${SESSION_LIST_COMMAND} --json`);
          const jsonStr = extractJSON2(output);
          if (jsonStr) {
            const data = JSON.parse(jsonStr);
            const subagentSessions = (data.sessions || []).filter(
              (s) => s.key && s.key.includes(":subagent:")
            );
            for (const s of subagentSessions) {
              const ageMs = s.ageMs || Infinity;
              const isActive = ageMs < 5 * 60 * 1e3;
              const isRecent = ageMs < 30 * 60 * 1e3;
              const match = s.key.match(/:subagent:([a-f0-9-]+)$/);
              const subagentId = match ? match[1] : s.sessionId;
              const shortId = subagentId.slice(0, 8);
              let taskSummary = "Unknown task";
              let label = null;
              const transcript = readTranscript(s.sessionId);
              for (const entry of transcript.slice(0, 15)) {
                if (entry.type === "message" && entry.message?.role === "user") {
                  const content = entry.message.content;
                  let text = "";
                  if (typeof content === "string") {
                    text = content;
                  } else if (Array.isArray(content)) {
                    const textPart = content.find((c) => c.type === "text");
                    if (textPart) text = textPart.text || "";
                  }
                  if (!text) continue;
                  const labelMatch = text.match(/Label:\s*([^\n]+)/i);
                  if (labelMatch) {
                    label = labelMatch[1].trim();
                  }
                  let taskMatch = text.match(/You were created to handle:\s*\*\*([^*]+)\*\*/i);
                  if (taskMatch) {
                    taskSummary = taskMatch[1].trim();
                    break;
                  }
                  taskMatch = text.match(/\*\*([A-Z]{2,5}-\d+:\s*[^*]+)\*\*/);
                  if (taskMatch) {
                    taskSummary = taskMatch[1].trim();
                    break;
                  }
                  const firstLine = text.split("\n")[0].replace(/^\*\*|\*\*$/g, "").trim();
                  if (firstLine.length > 10 && firstLine.length < 100) {
                    taskSummary = firstLine;
                    break;
                  }
                }
              }
              const messageCount = transcript.filter(
                (e) => e.type === "message" && e.message?.role
              ).length;
              subagents.push({
                id: subagentId,
                shortId,
                sessionId: s.sessionId,
                label: label || shortId,
                task: taskSummary,
                model: s.model?.replace("anthropic/", "") || "unknown",
                status: isActive ? "active" : isRecent ? "idle" : "stale",
                ageMs,
                ageFormatted: ageMs < 6e4 ? "Just now" : ageMs < 36e5 ? `${Math.round(ageMs / 6e4)}m ago` : `${Math.round(ageMs / 36e5)}h ago`,
                messageCount,
                tokens: s.totalTokens || 0
              });
            }
          }
        } catch (e) {
          console.error("Failed to get subagent status:", e.message);
        }
        return subagents.sort((a, b) => a.ageMs - b.ageMs);
      }
      return {
        getSystemStatus,
        getRecentActivity,
        getCapacity,
        getMemoryStats,
        getFullState,
        refreshState,
        startStateRefresh,
        stopStateRefresh,
        getData,
        getSubagentStatus
      };
    }
    module2.exports = { createStateModule: createStateModule2 };
  }
});

// src/extension-redaction.js
var require_extension_redaction = __commonJS({
  "src/extension-redaction.js"(exports2, module2) {
    function redactExtensionText(value) {
      return String(value).replace(
        /-----BEGIN [^-\r\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-\r\n]*PRIVATE KEY-----|$)/g,
        "[REDACTED PRIVATE KEY]"
      ).replace(/\b(Basic|Bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 [REDACTED]").replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [REDACTED]").replace(
        /\b(?:gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|sk-[A-Za-z0-9_-]{16,}|xox[baprs]-[A-Za-z0-9-]{16,})\b/g,
        "[REDACTED]"
      ).replace(
        /\b((?:api[_ -]?key|access[_ -]?token|refresh[_ -]?token|client[_ -]?secret|password|authorization)\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;]+)/gi,
        "$1[REDACTED]"
      );
    }
    module2.exports = { redactExtensionText };
  }
});

// src/extensions.js
var require_extensions = __commonJS({
  "src/extensions.js"(exports2, module2) {
    var fs2 = require("node:fs");
    var path2 = require("node:path");
    var { redactExtensionText } = require_extension_redaction();
    var LIMITS = Object.freeze({
      selectionBytes: 16384,
      snapshotBytes: 262144,
      extensions: 8,
      panels: 8,
      metrics: 24,
      columns: 12,
      rows: 100,
      text: 2048,
      label: 256
    });
    var ID = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/;
    var KEY = /^[a-z][a-z0-9_-]*$/;
    var VERSION = /^\d+\.\d+\.\d+$/;
    var MODES = /* @__PURE__ */ new Set(["core", "legacy", "extensions"]);
    var STALE_MS = 5 * 60 * 1e3;
    function record(value2) {
      return value2 !== null && typeof value2 === "object" && !Array.isArray(value2);
    }
    function text(value2, max = LIMITS.text) {
      return typeof value2 === "string" && value2.length <= max;
    }
    function value(value2) {
      return text(value2) || typeof value2 === "number" && Number.isFinite(value2);
    }
    function key(value2) {
      return text(value2, 64) && KEY.test(value2) && !["constructor", "prototype", "__proto__"].includes(value2);
    }
    function localized(label) {
      if (!record(label) || !text(label.en, LIMITS.label) || !label.en.trim() || !text(label["zh-CN"], LIMITS.label) || !label["zh-CN"].trim())
        throw new Error("invalid");
      return { en: redactExtensionText(label.en), "zh-CN": redactExtensionText(label["zh-CN"]) };
    }
    function list(items, max) {
      if (!Array.isArray(items) || items.length > max) throw new Error("invalid");
      return items;
    }
    function validId(id) {
      return text(id, 100) && ID.test(id);
    }
    function validVersion(version) {
      return text(version, 32) && VERSION.test(version);
    }
    function unique(items) {
      return new Set(items).size === items.length;
    }
    function validatePanels(panels) {
      const result = list(panels, LIMITS.panels).map((panel) => {
        if (!record(panel) || !key(panel.id)) throw new Error("invalid");
        const clean = { id: panel.id, type: panel.type, title: localized(panel.title) };
        if (panel.type === "metrics") {
          clean.metrics = list(panel.metrics, LIMITS.metrics).map((metric) => {
            if (!record(metric) || !value(metric.value)) throw new Error("invalid");
            return {
              label: localized(metric.label),
              value: typeof metric.value === "string" ? redactExtensionText(metric.value) : metric.value
            };
          });
        } else if (panel.type === "table") {
          clean.columns = list(panel.columns, LIMITS.columns).map((column) => {
            if (!record(column) || !key(column.key)) throw new Error("invalid");
            return { key: column.key, label: localized(column.label) };
          });
          if (!clean.columns.length || !unique(clean.columns.map((c) => c.key)))
            throw new Error("invalid");
          clean.rows = list(panel.rows, LIMITS.rows).map((row) => {
            if (!record(row)) throw new Error("invalid");
            const result2 = {};
            for (const column of clean.columns) {
              const cell = row[column.key];
              if (cell !== null && !value(cell)) throw new Error("invalid");
              result2[column.key] = typeof cell === "string" ? redactExtensionText(cell) : cell;
            }
            return result2;
          });
        } else throw new Error("invalid");
        return clean;
      });
      if (!unique(result.map((panel) => panel.id))) throw new Error("invalid");
      return result;
    }
    async function readBoundedJson(workspace, relative, maxBytes) {
      const root = await fs2.promises.realpath(workspace);
      let filename = root;
      const segments = relative.split("/");
      for (let i = 0; i < segments.length; i++) {
        filename = path2.join(filename, segments[i]);
        const stat = await fs2.promises.lstat(filename);
        if (stat.isSymbolicLink() || i < segments.length - 1 && !stat.isDirectory()) {
          throw new Error("unsafe");
        }
      }
      const parent = await fs2.promises.realpath(path2.dirname(filename));
      if (parent !== path2.dirname(filename)) throw new Error("unsafe");
      const handle = await fs2.promises.open(
        filename,
        fs2.constants.O_RDONLY | fs2.constants.O_NOFOLLOW | fs2.constants.O_NONBLOCK
      );
      try {
        const stat = await handle.stat();
        if (!stat.isFile() || stat.size > maxBytes) throw new Error("invalid");
        const buffer = Buffer.alloc(maxBytes + 1);
        let bytes = 0;
        while (bytes <= maxBytes) {
          const read = await handle.read(buffer, bytes, buffer.length - bytes, bytes);
          if (!read.bytesRead) break;
          bytes += read.bytesRead;
        }
        if (bytes > maxBytes) throw new Error("invalid");
        return JSON.parse(buffer.subarray(0, bytes).toString("utf8"));
      } finally {
        await handle.close();
      }
    }
    function createExtensionHost2({
      workspace,
      profile = "",
      agentId = "main",
      mode = process.env.COMMAND_CENTER_MODE,
      now = Date.now,
      refreshMs = 5e3,
      timeoutMs = 1e3,
      readJson = readBoundedJson
    }) {
      let cached = { schemaVersion: 1, mode: "core", items: [], diagnostic: "loading" };
      let lastRefresh = -Infinity;
      let inFlight = null;
      const reads = /* @__PURE__ */ new Map();
      const explicit = mode !== void 0 && mode !== "";
      if (explicit && !MODES.has(mode)) {
        cached = { schemaVersion: 1, mode: "core", items: [], diagnostic: "invalid_mode" };
      } else if (mode === "core" || mode === "legacy") {
        cached = { schemaVersion: 1, mode, items: [] };
      }
      const fixed = explicit && !MODES.has(mode) || mode === "core" || mode === "legacy";
      const fail = (diagnostic) => ({ schemaVersion: 1, mode: "core", items: [], diagnostic });
      async function boundedRead(relative, cap) {
        let operation = reads.get(relative);
        if (!operation) {
          if (reads.size >= LIMITS.extensions + 1) throw new Error("read_limit");
          operation = Promise.resolve().then(() => readJson(workspace, relative, cap));
          reads.set(relative, operation);
          operation.then(
            () => reads.delete(relative),
            () => reads.delete(relative)
          );
        }
        let timer;
        try {
          return await Promise.race([
            operation,
            new Promise((_, reject) => {
              timer = setTimeout(() => {
                const error = new Error("timeout");
                error.code = "ETIMEDOUT";
                reject(error);
              }, timeoutMs);
            })
          ]);
        } finally {
          clearTimeout(timer);
        }
      }
      async function load() {
        let selection;
        try {
          selection = await boundedRead("state/command-center/extensions.json", LIMITS.selectionBytes);
        } catch (error) {
          if (error.code === "ENOENT" && !explicit)
            return { schemaVersion: 1, mode: "legacy", items: [] };
          return fail(
            error.code === "ENOENT" ? "selection_unavailable" : error.code === "ETIMEDOUT" ? "refresh_timeout" : "selection_invalid"
          );
        }
        try {
          if (!record(selection) || selection.schemaVersion !== 1 || selection.profile !== profile || selection.agentId !== agentId || !MODES.has(selection.mode))
            throw new Error("invalid");
          list(selection.enabled, LIMITS.extensions);
          if (!selection.enabled.every(
            (entry) => record(entry) && validId(entry.id) && validVersion(entry.version)
          ) || !unique(selection.enabled.map((entry) => entry.id)))
            throw new Error("invalid");
        } catch {
          return fail("selection_invalid");
        }
        const selectedMode = explicit ? mode : selection.mode;
        if (selectedMode !== "extensions") return { schemaVersion: 1, mode: selectedMode, items: [] };
        const items = await Promise.all(
          selection.enabled.map(async (entry) => {
            const unavailable = (status, diagnostic) => ({
              id: entry.id,
              status,
              observedAt: null,
              panels: [],
              diagnostic
            });
            let snapshot;
            try {
              snapshot = await boundedRead(
                `state/command-center/extensions/${entry.id}.json`,
                LIMITS.snapshotBytes
              );
            } catch (error) {
              return unavailable(
                error.code === "ENOENT" ? "unavailable" : "error",
                error.code === "ENOENT" ? "snapshot_unavailable" : error.code === "ETIMEDOUT" ? "snapshot_timeout" : "snapshot_invalid"
              );
            }
            try {
              if (!record(snapshot) || snapshot.schemaVersion !== 1 || snapshot.id !== entry.id || snapshot.version !== entry.version || snapshot.profile !== profile || snapshot.agentId !== agentId || !["ready", "unavailable", "error"].includes(snapshot.status) || !text(snapshot.observedAt, 40) || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(snapshot.observedAt))
                throw new Error("invalid");
              const observed = Date.parse(snapshot.observedAt);
              if (!Number.isFinite(observed) || observed > now() + 6e4) throw new Error("invalid");
              const panels = validatePanels(snapshot.panels);
              return {
                id: entry.id,
                status: snapshot.status === "ready" && now() - observed > STALE_MS ? "stale" : snapshot.status,
                observedAt: snapshot.observedAt,
                panels: snapshot.status === "ready" ? panels : []
              };
            } catch {
              return unavailable("error", "snapshot_invalid");
            }
          })
        );
        return { schemaVersion: 1, mode: "extensions", items };
      }
      function refresh() {
        if (fixed) return Promise.resolve(cached);
        if (inFlight) return inFlight;
        lastRefresh = now();
        inFlight = load().then(
          (result) => {
            cached = result;
            return cached;
          },
          () => {
            cached = fail("refresh_failed");
            return cached;
          }
        ).finally(() => {
          inFlight = null;
        });
        return inFlight;
      }
      function getState() {
        if (!fixed && now() - lastRefresh >= refreshMs) void refresh();
        if (cached.mode === "extensions") {
          const items = cached.items.map(
            (item) => item.status === "ready" && now() - Date.parse(item.observedAt) > STALE_MS ? { ...item, status: "stale" } : item
          );
          if (items.some((item, i) => item !== cached.items[i])) cached = { ...cached, items };
        }
        return cached;
      }
      return { getState, refresh };
    }
    module2.exports = { createExtensionHost: createExtensionHost2, LIMITS, STALE_MS, validatePanels };
  }
});

// src/projects.js
var require_projects = __commonJS({
  "src/projects.js"(exports2, module2) {
    var fs2 = require("node:fs");
    var path2 = require("node:path");
    var { redactExtensionText } = require_extension_redaction();
    var LIMITS = Object.freeze({
      selectionBytes: 16384,
      snapshotBytes: 1048576,
      sources: 8,
      projects: 200,
      links: 20
    });
    var STALE_MS = 5 * 60 * 1e3;
    var ID = /^[a-z][a-z0-9-]{0,63}$/;
    var STAGES = /* @__PURE__ */ new Set(["inbox", "planned", "doing", "review", "done", "canceled", "unknown"]);
    var HEALTH = /* @__PURE__ */ new Set(["on-track", "at-risk", "blocked", "off-track", "unknown"]);
    var STATUSES = /* @__PURE__ */ new Set(["ready", "partial", "error", "unavailable"]);
    var record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
    var invalid = () => {
      throw new Error("invalid");
    };
    function string(value, max, required = false) {
      if (typeof value !== "string" || value.length > max || required && !value.trim() || Array.from(value).some((character) => {
        const code = character.charCodeAt(0);
        return code < 32 && ![9, 10, 13].includes(code) || code === 127;
      }))
        invalid();
      return value;
    }
    function id(value) {
      if (typeof value !== "string" || !ID.test(value)) invalid();
      return value;
    }
    function identifier(value) {
      string(value, 128, true);
      if (redactExtensionText(value) !== value) invalid();
      return value;
    }
    function display(value, max = 256, required = false) {
      return redactExtensionText(string(value, max, required));
    }
    function list(value, max) {
      if (!Array.isArray(value) || value.length > max) invalid();
      return value;
    }
    function timestamp(value) {
      string(value, 40, true);
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value)))
        invalid();
      date(value.slice(0, 10));
      return value;
    }
    function date(value) {
      if (value === null || value === void 0) return null;
      string(value, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)
        invalid();
      return value;
    }
    function count(value) {
      if (value === null || value === void 0) return null;
      if (!Number.isSafeInteger(value) || value < 0) invalid();
      return value;
    }
    function safeUrl(value) {
      if (value === null || value === void 0) return null;
      string(value, 2048, true);
      let url;
      try {
        url = new URL(value);
      } catch {
        invalid();
      }
      if (url.protocol !== "https:" || url.username || url.password || /\s/.test(value) || redactExtensionText(value) !== value)
        invalid();
      return url.href;
    }
    function validateProject(project) {
      if (!record(project) || !["project", "epic", "milestone"].includes(project.kind) || !STAGES.has(project.stage) || !HEALTH.has(project.health))
        invalid();
      const counts = project.counts === void 0 ? {} : project.counts;
      if (!record(counts)) invalid();
      const normalizedCounts = {
        total: count(counts.total),
        done: count(counts.done),
        blocked: count(counts.blocked)
      };
      if (normalizedCounts.total !== null && [normalizedCounts.done, normalizedCounts.blocked].some(
        (v) => v !== null && v > normalizedCounts.total
      ))
        invalid();
      return {
        id: identifier(project.id),
        title: display(project.title, 256, true),
        url: safeUrl(project.url),
        kind: project.kind,
        stage: project.stage,
        nativeStatus: display(project.nativeStatus),
        nativeStatusId: project.nativeStatusId === void 0 || project.nativeStatusId === null ? null : identifier(project.nativeStatusId),
        health: project.health,
        owner: project.owner === void 0 || project.owner === null ? null : display(project.owner),
        summary: display(project.summary === void 0 ? "" : project.summary, 2048),
        updatedAt: project.updatedAt === void 0 || project.updatedAt === null ? null : timestamp(project.updatedAt),
        targetDate: date(project.targetDate),
        counts: normalizedCounts,
        agents: list(project.agents === void 0 ? [] : project.agents, LIMITS.links).map(
          (v) => display(v, 256, true)
        ),
        sessionKeys: list(
          project.sessionKeys === void 0 ? [] : project.sessionKeys,
          LIMITS.links
        ).map((v) => display(v, 512, true)),
        dependencies: list(
          project.dependencies === void 0 ? [] : project.dependencies,
          LIMITS.links
        ).map((dependency) => {
          if (!record(dependency)) invalid();
          return { sourceId: id(dependency.sourceId), projectId: identifier(dependency.projectId) };
        })
      };
    }
    function validateProjectSnapshot(snapshot, { sourceId, provider, profile = "", agentId = "main", now = Date.now } = {}) {
      if (!record(snapshot) || snapshot.schemaVersion !== 1 || snapshot.sourceId !== sourceId || snapshot.provider !== provider || snapshot.profile !== profile || snapshot.agentId !== agentId || !STATUSES.has(snapshot.status))
        invalid();
      const observedAt = timestamp(snapshot.observedAt);
      if (Date.parse(observedAt) > now() + 6e4) invalid();
      const projects = list(snapshot.projects, LIMITS.projects).map(validateProject);
      if (new Set(projects.map((p) => p.id)).size !== projects.length) invalid();
      return {
        status: snapshot.status,
        observedAt,
        // Failed imports may carry validated last-known data with its original time.
        // The host exposes these only as stale, never as successful fresh data.
        projects
      };
    }
    async function readBoundedJson(workspace, relative, maxBytes) {
      const root = await fs2.promises.realpath(workspace);
      const parts = relative.split("/");
      let filename = root;
      let expected;
      for (let i = 0; i < parts.length; i++) {
        filename = path2.join(filename, parts[i]);
        const stat = await fs2.promises.lstat(filename);
        if (stat.isSymbolicLink() || (i < parts.length - 1 ? !stat.isDirectory() : !stat.isFile()))
          invalid();
        expected = stat;
      }
      if (expected.size > maxBytes || await fs2.promises.realpath(filename) !== filename) invalid();
      const handle = await fs2.promises.open(
        filename,
        fs2.constants.O_RDONLY | fs2.constants.O_NOFOLLOW | fs2.constants.O_NONBLOCK
      );
      try {
        const stat = await handle.stat();
        if (!stat.isFile() || stat.size > maxBytes || stat.ino !== expected.ino || stat.dev !== expected.dev || await fs2.promises.realpath(filename) !== filename)
          invalid();
        const buffer = Buffer.alloc(maxBytes + 1);
        let bytes = 0;
        while (bytes <= maxBytes) {
          const read = await handle.read(buffer, bytes, buffer.length - bytes, bytes);
          if (!read.bytesRead) break;
          bytes += read.bytesRead;
        }
        if (bytes > maxBytes || await fs2.promises.realpath(filename) !== filename) invalid();
        return JSON.parse(buffer.subarray(0, bytes).toString("utf8"));
      } finally {
        await handle.close();
      }
    }
    function portfolioStatus(sources) {
      const active = sources.filter((source) => source.status !== "disabled");
      if (!active.length) return "unavailable";
      if (active.every((source) => source.status === "ready")) return "ready";
      if (active.some((source) => ["ready", "partial", "stale"].includes(source.status)))
        return "partial";
      return active.some((source) => source.status === "error") ? "error" : "unavailable";
    }
    function createProjectHost2({
      workspace,
      profile = "",
      agentId = "main",
      now = Date.now,
      readJson = readBoundedJson,
      timeoutMs = 1e3,
      refreshMs = 5e3
    }) {
      let cached = { schemaVersion: 1, status: "unavailable", sources: [], diagnostic: "loading" };
      let lastRefresh = -Infinity;
      let inFlight;
      const reads = /* @__PURE__ */ new Map();
      const lastValid = /* @__PURE__ */ new Map();
      const selectionPath = "state/command-center/project-sources.json";
      const failed = (diagnostic, status = "error") => ({
        schemaVersion: 1,
        status,
        sources: [],
        diagnostic
      });
      async function boundedRead(relative, cap) {
        let operation = reads.get(relative);
        if (!operation) {
          if (relative !== selectionPath && reads.size >= LIMITS.sources) throw new Error("read_limit");
          operation = Promise.resolve().then(() => readJson(workspace, relative, cap));
          reads.set(relative, operation);
          operation.then(
            () => reads.delete(relative),
            () => reads.delete(relative)
          );
        }
        let timer;
        try {
          return await Promise.race([
            operation,
            new Promise((_, reject) => {
              timer = setTimeout(() => {
                const error = new Error("timeout");
                error.code = "ETIMEDOUT";
                reject(error);
              }, timeoutMs);
            })
          ]);
        } finally {
          clearTimeout(timer);
        }
      }
      async function load() {
        let selection;
        try {
          selection = await boundedRead(selectionPath, LIMITS.selectionBytes);
        } catch (error) {
          lastValid.clear();
          return failed(
            error.code === "ENOENT" ? "selection_unavailable" : "selection_invalid",
            error.code === "ENOENT" ? "unavailable" : "error"
          );
        }
        let entries;
        try {
          if (!record(selection) || selection.schemaVersion !== 1 || selection.profile !== profile || selection.agentId !== agentId)
            invalid();
          entries = list(selection.sources, LIMITS.sources).map((entry) => {
            if (!record(entry) || typeof entry.enabled !== "boolean") invalid();
            return {
              id: id(entry.id),
              provider: id(entry.provider),
              label: display(entry.label, 256, true),
              enabled: entry.enabled
            };
          });
          if (new Set(entries.map((entry) => entry.id)).size !== entries.length) invalid();
        } catch {
          lastValid.clear();
          return failed("selection_invalid");
        }
        const selected = new Set(
          entries.filter((entry) => entry.enabled).map((entry) => JSON.stringify([entry.id, entry.provider]))
        );
        for (const key of lastValid.keys()) if (!selected.has(key)) lastValid.delete(key);
        const sources = await Promise.all(
          entries.map(async (entry) => {
            const base = { id: entry.id, provider: entry.provider, label: entry.label };
            const key = JSON.stringify([entry.id, entry.provider]);
            if (!entry.enabled) return { ...base, status: "disabled", observedAt: null, projects: [] };
            const failure = (status, diagnostic, observedAt = null) => {
              const previous = lastValid.get(key);
              return previous ? { ...base, ...previous, status: "stale", diagnostic } : { ...base, status, observedAt, projects: [], diagnostic };
            };
            try {
              const input = await boundedRead(
                `state/command-center/projects/${entry.id}.json`,
                LIMITS.snapshotBytes
              );
              const result = validateProjectSnapshot(input, {
                sourceId: entry.id,
                provider: entry.provider,
                profile,
                agentId,
                now
              });
              const previous = lastValid.get(key);
              if (["error", "unavailable"].includes(result.status)) {
                if (result.projects.length && (!previous || Date.parse(result.observedAt) >= Date.parse(previous.observedAt))) {
                  lastValid.set(key, result);
                }
                return failure(result.status, `source_${result.status}`, result.observedAt);
              }
              if (previous && Date.parse(result.observedAt) < Date.parse(previous.observedAt))
                return failure("error", "snapshot_older");
              lastValid.set(key, result);
              return {
                ...base,
                ...result,
                status: now() - Date.parse(result.observedAt) > STALE_MS ? "stale" : result.status
              };
            } catch (error) {
              return failure(
                error.code === "ENOENT" ? "unavailable" : "error",
                error.code === "ENOENT" ? "snapshot_unavailable" : error.code === "ETIMEDOUT" ? "snapshot_timeout" : "snapshot_invalid"
              );
            }
          })
        );
        return { schemaVersion: 1, status: portfolioStatus(sources), sources };
      }
      function refresh() {
        if (inFlight) return inFlight;
        lastRefresh = now();
        inFlight = load().then(
          (result) => {
            cached = result;
            return getCached();
          },
          () => {
            cached = failed("refresh_failed");
            return cached;
          }
        ).finally(() => {
          inFlight = null;
        });
        return inFlight;
      }
      function getCached() {
        const sources = cached.sources.map(
          (source) => ["ready", "partial"].includes(source.status) && now() - Date.parse(source.observedAt) > STALE_MS ? { ...source, status: "stale" } : source
        );
        if (sources.some((source, i) => source !== cached.sources[i]))
          cached = { ...cached, sources, status: portfolioStatus(sources) };
        return cached;
      }
      function getState() {
        if (now() - lastRefresh >= refreshMs) void refresh();
        return getCached();
      }
      return { getState, refresh };
    }
    module2.exports = { createProjectHost: createProjectHost2, validateProjectSnapshot, readBoundedJson, LIMITS, STALE_MS };
  }
});

// src/work-graph.js
var require_work_graph = __commonJS({
  "src/work-graph.js"(exports2, module2) {
    var { readBoundedJson } = require_projects();
    var { redactExtensionText } = require_extension_redaction();
    var KINDS = /* @__PURE__ */ new Set(["outcome", "task", "run", "agent", "role", "topic"]);
    var STATES = /* @__PURE__ */ new Set([
      "planned",
      "doing",
      "review",
      "done",
      "canceled",
      "unknown",
      "active",
      "waiting",
      "finished"
    ]);
    var RELATIONS = {
      contains: [["outcome", "task"], ["task"]],
      "works-on": [["task"], ["run"]],
      runs: [["agent"], ["run"]],
      role: [["task", "run"], ["role"]],
      topic: [["task"], ["topic"]],
      blocks: [["task"], ["task"]]
    };
    var bad = () => {
      throw new Error("invalid");
    };
    var list = (x, n) => {
      if (!Array.isArray(x) || x.length > n) bad();
      return x;
    };
    function string(x, n = 256) {
      if (typeof x !== "string" || x.length > n || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x)) bad();
      return redactExtensionText(x);
    }
    function id(x) {
      const s = string(x, 2048);
      if (!s || s !== x) bad();
      return s;
    }
    function date(x, now) {
      string(x, 40);
      if (!/^\d{4}-\d\d-\d\dT/.test(x) || !Number.isFinite(Date.parse(x)) || new Date(x).toISOString().slice(0, 10) !== x.slice(0, 10) || Date.parse(x) > now + 6e4)
        bad();
      return x;
    }
    function validateWorkGraph(graph, { profile = "", agentId = "main", now = Date.now() } = {}) {
      if (!graph || graph.schemaVersion !== 1 || graph.profile !== profile || graph.agentId !== agentId)
        bad();
      const observedAt = date(graph.observedAt, now);
      const sources = list(graph.sources, 8).map((s) => ({
        id: id(s.id),
        provider: string(s.provider, 32),
        observedAt: date(s.observedAt, now),
        complete: s.complete === true
      }));
      const sourceIds = new Set(sources.map((s) => s.id));
      if (sourceIds.size !== sources.length) bad();
      const nodes = list(graph.nodes, 2e3).map((n) => {
        if (!KINDS.has(n.kind) || !STATES.has(n.state) || !sourceIds.has(n.sourceId) && !["agent", "role"].includes(n.kind))
          bad();
        return {
          id: id(n.id),
          sourceId: id(n.sourceId),
          kind: n.kind,
          title: string(n.title),
          state: n.state,
          nativeStatus: string(n.nativeStatus || ""),
          observedAt: date(n.observedAt, now),
          nativeId: n.nativeId ? id(n.nativeId) : null,
          identifier: n.identifier ? string(n.identifier) : null,
          sessionKey: n.sessionKey ? id(n.sessionKey) : null,
          agent: n.agent ? id(n.agent) : null
        };
      });
      const index = new Map(nodes.map((n) => [n.id, n]));
      if (index.size !== nodes.length) bad();
      const unique = /* @__PURE__ */ new Set();
      const edges = list(graph.edges, 5e3).map((e) => {
        const from = index.get(e.from), to = index.get(e.to), types = RELATIONS[e.relation];
        if (!from || !to || e.from === e.to || !types || !types[0].includes(from.kind) || !types[1].includes(to.kind) || !["observed", "inferred"].includes(e.basis))
          bad();
        if (["contains", "works-on", "blocks", "topic"].includes(e.relation) && from.sourceId !== to.sourceId)
          bad();
        if (["contains", "blocks", "runs"].includes(e.relation) && e.basis !== "observed") bad();
        const k = JSON.stringify([e.from, e.to, e.relation, e.basis]);
        if (unique.has(k)) bad();
        unique.add(k);
        return {
          from: e.from,
          to: e.to,
          relation: e.relation,
          basis: e.basis,
          evidence: string(e.evidence, 512)
        };
      });
      const children = /* @__PURE__ */ new Map();
      for (const e of edges)
        if (e.relation === "contains") {
          if (!children.has(e.from)) children.set(e.from, []);
          children.get(e.from).push(e.to);
        }
      const visited = /* @__PURE__ */ new Set(), stack = /* @__PURE__ */ new Set();
      function visit(k) {
        if (stack.has(k)) bad();
        if (visited.has(k)) return;
        stack.add(k);
        for (const child of children.get(k) || []) visit(child);
        stack.delete(k);
        visited.add(k);
      }
      for (const k of index.keys()) visit(k);
      const stale = sources.some((s) => now - Date.parse(s.observedAt) > 3e5);
      return {
        schemaVersion: 1,
        profile,
        agentId,
        observedAt,
        status: stale ? "stale" : sources.some((s) => !s.complete) || (graph.warnings || []).length ? "partial" : "ready",
        sources,
        nodes,
        edges,
        warnings: list(graph.warnings || [], 20).map((x) => string(x, 64))
      };
    }
    function createWorkGraphHost2({
      workspace,
      profile = "",
      agentId = "main",
      readJson = readBoundedJson,
      now = Date.now
    }) {
      let pending = null, cached = { status: "unavailable", nodes: [], edges: [], sources: [] }, last = -Infinity;
      async function load() {
        try {
          cached = validateWorkGraph(
            await readJson(workspace, "state/command-center/work-graph.json", 2097152),
            { profile, agentId, now: now() }
          );
        } catch {
          cached = { status: "unavailable", nodes: [], edges: [], sources: [] };
        }
        return cached;
      }
      function refresh() {
        if (pending) return pending;
        if (now() - last < 1e3) return Promise.resolve(cached);
        last = now();
        pending = load().finally(() => {
          pending = null;
        });
        return pending;
      }
      return { refresh };
    }
    module2.exports = { validateWorkGraph, createWorkGraphHost: createWorkGraphHost2 };
  }
});

// src/intel.js
var require_intel = __commonJS({
  "src/intel.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    function createIntelModule2(deps) {
      const { CONFIG: CONFIG2 } = deps;
      const SIX_HOURS = 6 * 60 * 60 * 1e3;
      const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1e3;
      function getFreshness(ageMs) {
        if (ageMs < SIX_HOURS) return "fresh";
        if (ageMs < TWENTY_FOUR_HOURS) return "aging";
        return "stale";
      }
      function getIntelStats() {
        const intelDir = path2.join(CONFIG2.paths.workspace, "intel");
        const now = Date.now();
        const result = {
          totalFiles: 0,
          freshCount: 0,
          agingCount: 0,
          staleCount: 0,
          files: [],
          assignments: /* @__PURE__ */ Object.create(null)
        };
        if (!fs2.existsSync(intelDir)) {
          return result;
        }
        const entries = fs2.readdirSync(intelDir, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
          const filePath = path2.join(intelDir, entry.name);
          let stat;
          try {
            stat = fs2.statSync(filePath);
          } catch (e) {
            continue;
          }
          const ageMs = now - stat.mtimeMs;
          const freshness = getFreshness(ageMs);
          let agent = null;
          try {
            const fd = fs2.openSync(filePath, "r");
            let head;
            try {
              const buffer = Buffer.alloc(1024);
              const bytesRead = fs2.readSync(fd, buffer, 0, 1024, 0);
              head = buffer.toString("utf8", 0, bytesRead);
            } finally {
              fs2.closeSync(fd);
            }
            const lines = head.split("\n").slice(0, 10);
            for (const line of lines) {
              const match = line.match(/(?:\*\*)?Agent(?:\*\*)?:\s*(.+)/i);
              if (match) {
                agent = match[1].replace(/\*\*/g, "").replace(/\s*[|(].*$/, "").trim();
                break;
              }
              const matchCz = line.match(/(?:\*\*)?Zpracoval(?:\*\*)?:\s*(.+)/i);
              if (matchCz) {
                agent = matchCz[1].replace(/\*\*/g, "").replace(/\s*[|(].*$/, "").trim();
                break;
              }
              const matchAutor = line.match(/(?:\*\*)?Autor(?:\*\*)?:\s*(.+)/i);
              if (matchAutor) {
                agent = matchAutor[1].replace(/\*\*/g, "").replace(/,.*/, "").trim();
                break;
              }
            }
          } catch (e) {
          }
          const fileInfo = {
            name: entry.name,
            agent: agent || "Unknown",
            modified: stat.mtime.toISOString(),
            ageMs,
            freshness
          };
          result.files.push(fileInfo);
          if (freshness === "fresh") result.freshCount++;
          else if (freshness === "aging") result.agingCount++;
          else result.staleCount++;
          const agentKey = fileInfo.agent;
          result.assignments[agentKey] = (result.assignments[agentKey] || 0) + 1;
        }
        result.totalFiles = result.files.length;
        result.files.sort((a, b) => a.ageMs - b.ageMs);
        return result;
      }
      return { getIntelStats };
    }
    module2.exports = { createIntelModule: createIntelModule2 };
  }
});

// src/markdown-table.js
var require_markdown_table = __commonJS({
  "src/markdown-table.js"(exports2, module2) {
    function splitTableRow(line) {
      line = line.trim();
      if (!line.startsWith("|")) return [];
      const cells = [];
      let cell = "";
      for (let i = 1; i < line.length; i++) {
        const char = line[i];
        if (char === "\\" && ["|", "\\"].includes(line[i + 1])) {
          cell += line[++i];
        } else if (char === "|") {
          cells.push(cell.trim());
          cell = "";
          if (i === line.length - 1) return cells;
        } else {
          cell += char;
        }
      }
      cells.push(cell.trim());
      return cells;
    }
    function isTableSeparator(line, columnCount) {
      const cells = splitTableRow(line);
      return cells.length === columnCount && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
    }
    module2.exports = { splitTableRow, isTableSeparator };
  }
});

// src/pipeline.js
var require_pipeline = __commonJS({
  "src/pipeline.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    var { splitTableRow, isTableSeparator } = require_markdown_table();
    function createPipelineModule2(deps) {
      const { CONFIG: CONFIG2 } = deps;
      function parseMarkdownTable(content) {
        const lines = content.split("\n");
        const tables = [];
        let headers = [];
        let inTable = false;
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (line.startsWith("|") && line.includes("|") && !inTable) {
            const cells = splitTableRow(line);
            const nextLine = (lines[i + 1] || "").trim();
            if (isTableSeparator(nextLine, cells.length)) {
              headers = cells.map((c) => c.toLowerCase().replace(/[^a-z0-9]/g, "_"));
              inTable = true;
              i++;
              continue;
            }
          }
          if (inTable && line.startsWith("|")) {
            const cells = splitTableRow(line);
            if (cells.some(Boolean)) {
              const row = /* @__PURE__ */ Object.create(null);
              headers.forEach((h, idx) => {
                row[h] = cells[idx] || "";
              });
              tables.push(row);
            }
          } else if (inTable && !line.startsWith("|")) {
            inTable = false;
          }
        }
        return tables;
      }
      function getPipelineStats() {
        const intelDir = path2.join(CONFIG2.paths.workspace, "intel");
        const result = {
          pipelines: []
        };
        if (!fs2.existsSync(intelDir)) {
          return result;
        }
        const entries = fs2.readdirSync(intelDir, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isFile()) continue;
          if (!entry.name.endsWith(".md")) continue;
          const nameUpper = entry.name.toUpperCase();
          if (!nameUpper.includes("PIPELINE") && !nameUpper.includes("QUEUE")) continue;
          const filePath = path2.join(intelDir, entry.name);
          let content;
          try {
            content = fs2.readFileSync(filePath, "utf8");
          } catch (e) {
            continue;
          }
          let stat;
          try {
            stat = fs2.statSync(filePath);
          } catch (e) {
            continue;
          }
          const rows = parseMarkdownTable(content);
          const totalItems = rows.length;
          const statusCounts = /* @__PURE__ */ Object.create(null);
          for (const row of rows) {
            const statusValue = row.status || row.email_odesl_n_ || row.stav || "";
            if (statusValue) {
              const normalized = statusValue.replace(/[*_]/g, "").trim().toUpperCase();
              if (normalized && normalized !== "-") {
                statusCounts[normalized] = (statusCounts[normalized] || 0) + 1;
              }
            }
          }
          const name = entry.name.replace(/\.md$/i, "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
          result.pipelines.push({
            name,
            file: entry.name,
            totalItems,
            statusCounts,
            lastModified: stat.mtime.toISOString()
          });
        }
        result.pipelines.sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));
        return result;
      }
      return { getPipelineStats };
    }
    module2.exports = { createPipelineModule: createPipelineModule2 };
  }
});

// src/monetization.js
var require_monetization = __commonJS({
  "src/monetization.js"(exports2, module2) {
    var fs2 = require("fs");
    var path2 = require("path");
    var { splitTableRow, isTableSeparator } = require_markdown_table();
    function hasPositiveRevenue(value) {
      const amount = value.replace(/\*\*/g, "").trim();
      const match = amount.match(
        /^(?:(?:[$€£]|USD|EUR|GBP|CZK|KČ)\s*)?([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(?:USD|EUR|GBP|CZK|KČ)?(?:\s*\/(?:mo|month|yr|year))?$/i
      );
      return !!match && Number(match[1].replace(/,/g, "")) > 0;
    }
    function createMonetizationModule2(deps) {
      const { CONFIG: CONFIG2 } = deps;
      function getMonetizationStats() {
        const trackerPath = path2.join(CONFIG2.paths.workspace, "intel", "MONETIZATION-TRACKER.md");
        const result = {
          firms: [],
          totalFirms: 0,
          highPriority: 0,
          revenueFirms: 0
        };
        if (!fs2.existsSync(trackerPath)) {
          return result;
        }
        let content;
        try {
          content = fs2.readFileSync(trackerPath, "utf8");
        } catch (e) {
          return result;
        }
        const lines = content.split("\n");
        let headers = [];
        let inTable = false;
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          const cells = splitTableRow(line);
          if (!inTable && cells.length) {
            const normalizedHeaders = cells.map(
              (cell) => cell.replace(/\*\*/g, "").trim().toLowerCase()
            );
            if (normalizedHeaders.some((header) => ["firma", "company", "firm"].includes(header)) && isTableSeparator(lines[i + 1] || "", cells.length)) {
              headers = normalizedHeaders;
              inTable = true;
              i++;
              continue;
            }
          }
          if (inTable && cells.length) {
            const column = (...names) => {
              const index = headers.findIndex((header) => names.includes(header));
              return (cells[index] || "").trim();
            };
            const firm = {
              name: column("firma", "company", "firm").replace(/\*\*/g, "").trim(),
              revenue: column("revenue"),
              milestone: column("milestone"),
              blocker: column("blocker"),
              priority: column("priority").replace(/\*\*/g, "").trim().toUpperCase()
            };
            if (!firm.name || firm.name === "-") continue;
            result.firms.push(firm);
            if (firm.priority === "HIGH") result.highPriority++;
            if (hasPositiveRevenue(firm.revenue)) {
              result.revenueFirms++;
            }
          } else if (inTable && !line.startsWith("|")) {
            inTable = false;
          }
        }
        result.totalFirms = result.firms.length;
        return result;
      }
      return { getMonetizationStats };
    }
    module2.exports = { createMonetizationModule: createMonetizationModule2 };
  }
});

// src/index.js
var http = require("http");
var fs = require("fs");
var path = require("path");
var args = process.argv.slice(2);
var cliProfile = null;
var cliPort = null;
for (let i = 0; i < args.length; i++) {
  switch (args[i]) {
    case "--profile":
    case "-p":
      cliProfile = args[++i];
      break;
    case "--port":
      cliPort = parseInt(args[++i], 10);
      break;
    case "--help":
    case "-h":
      console.log(`
OpenClaw Command Center

Usage: node lib/server.js [options]

Options:
  --profile, -p <name>  OpenClaw profile (uses ~/.openclaw-<name>)
  --port <port>         Server port (default: 3333)
  --help, -h            Show this help

Environment:
  OPENCLAW_PROFILE      Same as --profile
  PORT                  Same as --port

Examples:
  node lib/server.js --profile production
  node lib/server.js -p dev --port 3334
`);
      process.exit(0);
  }
}
if (cliProfile) {
  process.env.OPENCLAW_PROFILE = cliProfile;
}
if (cliPort) {
  process.env.PORT = cliPort.toString();
}
var { getVersion } = require_utils();
var { CONFIG, getOpenClawDir } = require_config();
var { handleJobsRequest, isJobsRoute } = require_jobs();
var { runOpenClaw, runOpenClawAsync, extractJSON } = require_openclaw();
var { getSystemVitals, checkOptionalDeps, getOptionalDeps } = require_vitals();
var { checkAuth, getUnauthorizedPage } = require_auth();
var { loadPrivacySettings, savePrivacySettings } = require_privacy();
var {
  loadOperators,
  saveOperators,
  getOperatorBySlackId,
  startOperatorsRefresh,
  calculateOperatorStats
} = require_operators();
var { createSessionsModule } = require_sessions();
var { createCronHost } = require_cron();
var cronHost = createCronHost({ run: runOpenClawAsync });
var { getCerebroTopics, updateTopicStatus } = require_cerebro();
var {
  getDailyTokenUsage,
  getTokenStats,
  getCostBreakdown,
  startTokenUsageRefresh,
  refreshTokenUsageAsync
} = require_tokens();
var { getLlmUsage, getRoutingStats, startLlmUsageRefresh } = require_llm_usage();
var { executeAction } = require_actions();
var { migrateDataDir } = require_data();
var { createStateModule } = require_state();
var { createExtensionHost } = require_extensions();
var { createProjectHost } = require_projects();
var { createWorkGraphHost } = require_work_graph();
var { createIntelModule } = require_intel();
var { createPipelineModule } = require_pipeline();
var { createMonetizationModule } = require_monetization();
var PORT = CONFIG.server.port;
var DASHBOARD_DIR = path.join(__dirname, "../public");
var PATHS = CONFIG.paths;
var AUTH_CONFIG = {
  mode: CONFIG.auth.mode,
  token: CONFIG.auth.token,
  allowedUsers: CONFIG.auth.allowedUsers,
  allowedIPs: CONFIG.auth.allowedIPs,
  publicPaths: CONFIG.auth.publicPaths
};
var DATA_DIR = path.join(getOpenClawDir(), "command-center", "data");
var LEGACY_DATA_DIR = path.join(DASHBOARD_DIR, "data");
var sseClients = /* @__PURE__ */ new Set();
function sendSSE(res, event, data) {
  try {
    res.write(`event: ${event}
data: ${JSON.stringify(data)}

`);
  } catch (e) {
  }
}
function broadcastSSE(event, data) {
  for (const client of sseClients) {
    sendSSE(client, event, data);
  }
}
var sessions = createSessionsModule({
  getOpenClawDir,
  getOperatorBySlackId: (slackId) => getOperatorBySlackId(DATA_DIR, slackId),
  runOpenClaw,
  runOpenClawAsync,
  extractJSON
});
var extensionHost = createExtensionHost({
  workspace: PATHS.workspace,
  profile: process.env.OPENCLAW_PROFILE || "",
  agentId: process.env.OPENCLAW_AGENT || "main"
});
var projectHost = createProjectHost({
  workspace: PATHS.workspace,
  profile: process.env.OPENCLAW_PROFILE || "",
  agentId: process.env.OPENCLAW_AGENT || "main"
});
var workGraphHost = createWorkGraphHost({
  workspace: PATHS.workspace,
  profile: process.env.OPENCLAW_PROFILE || "",
  agentId: process.env.OPENCLAW_AGENT || "main"
});
var intelModule = createIntelModule({ CONFIG });
var pipelineModule = createPipelineModule({ CONFIG });
var monetizationModule = createMonetizationModule({ CONFIG });
var state = createStateModule({
  CONFIG,
  getOpenClawDir,
  getSessions: (opts) => sessions.getSessions(opts),
  getSystemVitals,
  getCronJobs: () => cronHost.getState().jobs,
  getCronStatus: () => cronHost.getState().status,
  loadOperators: () => loadOperators(DATA_DIR),
  calculateOperatorStats,
  getLlmUsage: () => getLlmUsage(PATHS.state),
  getDailyTokenUsage: () => getDailyTokenUsage(getOpenClawDir),
  getTokenStats,
  getCerebroTopics: (opts) => getCerebroTopics(PATHS.cerebro, opts),
  runOpenClaw,
  extractJSON,
  readTranscript: (sessionId) => sessions.readTranscript(sessionId),
  getExtensions: () => extensionHost.getState(),
  getIntelStats: () => intelModule.getIntelStats(),
  getPipelineStats: () => pipelineModule.getPipelineStats(),
  getMonetizationStats: () => monetizationModule.getMonetizationStats()
});
process.nextTick(() => migrateDataDir(DATA_DIR, LEGACY_DATA_DIR));
startOperatorsRefresh(DATA_DIR, getOpenClawDir);
startLlmUsageRefresh();
startTokenUsageRefresh(getOpenClawDir);
function serveStatic(req, res) {
  const requestUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname;
  if (pathname.includes("..")) {
    res.writeHead(400);
    res.end("Bad request");
    return;
  }
  const normalizedPath = path.normalize(pathname).replace(/^[/\\]+/, "");
  const filePath = path.join(DASHBOARD_DIR, normalizedPath);
  const resolvedDashboardDir = path.resolve(DASHBOARD_DIR);
  const resolvedFilePath = path.resolve(filePath);
  if (!resolvedFilePath.startsWith(resolvedDashboardDir + path.sep) && resolvedFilePath !== resolvedDashboardDir) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  const ext = path.extname(filePath);
  const contentTypes = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "text/javascript",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml"
  };
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const headers = { "Content-Type": contentTypes[ext] || "text/plain" };
    if ([".html", ".css", ".js", ".json"].includes(ext)) {
      headers["Cache-Control"] = "no-store";
    }
    res.writeHead(200, headers);
    res.end(content);
  });
}
function handleApi(req, res) {
  const sessionsList = sessions.getSessions();
  const capacity = state.getCapacity(sessions.getSessions({ limit: null }));
  const tokenStats = getTokenStats(sessionsList, capacity, CONFIG);
  const data = {
    sessions: sessionsList,
    cron: cronHost.getState().jobs,
    cronStatus: cronHost.getState().status,
    system: state.getSystemStatus(),
    activity: state.getRecentActivity(),
    tokenStats,
    capacity,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data, null, 2));
}
var server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const urlParts = req.url.split("?");
  const pathname = urlParts[0];
  const query = new URLSearchParams(urlParts[1] || "");
  if (pathname === "/api/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", port: PORT, timestamp: (/* @__PURE__ */ new Date()).toISOString() }));
    return;
  }
  const isPublicPath = AUTH_CONFIG.publicPaths.some(
    (p) => pathname === p || pathname.startsWith(p + "/")
  );
  if (!isPublicPath && AUTH_CONFIG.mode !== "none") {
    const authResult = checkAuth(req, AUTH_CONFIG);
    if (!authResult.authorized) {
      console.log(`[AUTH] Denied: ${authResult.reason} (path: ${pathname})`);
      res.writeHead(403, { "Content-Type": "text/html" });
      res.end(getUnauthorizedPage(authResult.reason, authResult.user, AUTH_CONFIG));
      return;
    }
    req.authUser = authResult.user;
    if (authResult.user?.login || authResult.user?.email) {
      console.log(
        `[AUTH] Allowed: ${authResult.user.login || authResult.user.email} (path: ${pathname})`
      );
    } else {
      console.log(`[AUTH] Allowed: ${req.socket?.remoteAddress} (path: ${pathname})`);
    }
  }
  if (pathname === "/api/status") {
    handleApi(req, res);
  } else if (pathname === "/api/work-graph") {
    if (req.method !== "GET") {
      res.writeHead(405, { Allow: "GET" });
      res.end();
      return;
    }
    const graph = await workGraphHost.refresh();
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(graph));
  } else if (pathname === "/api/projects") {
    if (req.method !== "GET") {
      res.writeHead(405, { "Content-Type": "application/json", Allow: "GET" });
      res.end(JSON.stringify({ error: "Read-only project view" }));
      return;
    }
    await projectHost.refresh();
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    });
    res.end(JSON.stringify(projectHost.getState()));
  } else if (pathname === "/api/session") {
    const sessionKey = query.get("key");
    if (!sessionKey) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing session key" }));
      return;
    }
    const detail = await sessions.getSessionDetailAsync(sessionKey);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(detail, null, 2));
  } else if (pathname === "/api/cerebro") {
    const offset = parseInt(query.get("offset") || "0", 10);
    const limit = parseInt(query.get("limit") || "20", 10);
    const statusFilter = query.get("status") || "all";
    const data = getCerebroTopics(PATHS.cerebro, { offset, limit, status: statusFilter });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data, null, 2));
  } else if (pathname.startsWith("/api/cerebro/topic/") && pathname.endsWith("/status") && req.method === "POST") {
    const topicId = decodeURIComponent(
      pathname.replace("/api/cerebro/topic/", "").replace("/status", "")
    );
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        const { status: newStatus } = JSON.parse(body);
        if (!newStatus || !["active", "resolved", "parked"].includes(newStatus)) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({ error: "Invalid status. Must be: active, resolved, or parked" })
          );
          return;
        }
        const result = updateTopicStatus(PATHS.cerebro, topicId, newStatus);
        if (result.error) {
          res.writeHead(result.code || 500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: result.error }));
          return;
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result, null, 2));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid JSON body" }));
      }
    });
    return;
  } else if (pathname === "/api/llm-quota") {
    const data = getLlmUsage(PATHS.state);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data, null, 2));
  } else if (pathname === "/api/cost-breakdown") {
    const data = getCostBreakdown(CONFIG, (opts) => sessions.getSessions(opts), getOpenClawDir);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data, null, 2));
  } else if (pathname === "/api/subagents") {
    const data = state.getSubagentStatus();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ subagents: data }, null, 2));
  } else if (pathname === "/api/action") {
    const action = query.get("action");
    if (!action) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing action parameter" }));
      return;
    }
    const result = executeAction(action, { runOpenClaw, extractJSON, PORT });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(result, null, 2));
  } else if (pathname === "/api/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    });
    sseClients.add(res);
    console.log(`[SSE] Client connected (total: ${sseClients.size})`);
    sendSSE(res, "connected", { message: "Connected to Command Center", timestamp: Date.now() });
    const cachedState = state.getFullState();
    if (cachedState) {
      sendSSE(res, "update", cachedState);
    } else {
      sendSSE(res, "update", { sessions: [], loading: true });
    }
    req.on("close", () => {
      sseClients.delete(res);
      console.log(`[SSE] Client disconnected (total: ${sseClients.size})`);
    });
    return;
  } else if (pathname === "/api/whoami") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify(
        {
          authMode: AUTH_CONFIG.mode,
          user: req.authUser || null
        },
        null,
        2
      )
    );
  } else if (pathname === "/api/about") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify(
        {
          name: "OpenClaw Command Center",
          version: getVersion(),
          description: "A Starcraft-inspired dashboard for AI agent orchestration",
          license: "MIT",
          repository: "https://github.com/jontsai/openclaw-command-center",
          builtWith: ["OpenClaw", "Node.js", "Vanilla JS"],
          inspirations: ["Starcraft", "Inside Out", "iStatMenus", "DaisyDisk", "Gmail"]
        },
        null,
        2
      )
    );
  } else if (pathname === "/api/state") {
    const fullState = state.getFullState();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(fullState, null, 2));
  } else if (pathname === "/api/vitals") {
    const vitals = getSystemVitals();
    const optionalDeps = getOptionalDeps();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ vitals, optionalDeps }, null, 2));
  } else if (pathname === "/api/capacity") {
    const capacity = state.getCapacity(sessions.getSessions({ limit: null }));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(capacity, null, 2));
  } else if (pathname === "/api/sessions") {
    const page = parseInt(query.get("page")) || 1;
    const pageSize = parseInt(query.get("pageSize")) || 20;
    const statusFilter = query.get("status");
    const allSessions = sessions.getSessions({ limit: null });
    const statusCounts = {
      all: allSessions.length,
      live: allSessions.filter((s) => s.active).length,
      recent: allSessions.filter((s) => !s.active && s.recentlyActive).length,
      idle: allSessions.filter((s) => !s.active && !s.recentlyActive).length
    };
    let filteredSessions = allSessions;
    if (statusFilter === "live") {
      filteredSessions = allSessions.filter((s) => s.active);
    } else if (statusFilter === "recent") {
      filteredSessions = allSessions.filter((s) => !s.active && s.recentlyActive);
    } else if (statusFilter === "idle") {
      filteredSessions = allSessions.filter((s) => !s.active && !s.recentlyActive);
    }
    const total = filteredSessions.length;
    const totalPages = Math.ceil(total / pageSize);
    const offset = (page - 1) * pageSize;
    const displaySessions = filteredSessions.slice(offset, offset + pageSize);
    const tokenStats = getTokenStats(allSessions, state.getCapacity(allSessions), CONFIG);
    const capacity = state.getCapacity(sessions.getSessions({ limit: null }));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify(
        {
          sessions: displaySessions,
          catalog: sessions.getCatalogStatus(),
          pagination: {
            page,
            pageSize,
            total,
            totalPages,
            hasPrev: page > 1,
            hasNext: page < totalPages
          },
          statusCounts,
          tokenStats,
          capacity
        },
        null,
        2
      )
    );
  } else if (pathname === "/api/cron") {
    const snapshot = cronHost.getState();
    const cron = snapshot.jobs;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ cron, cronStatus: snapshot.status }, null, 2));
  } else if (pathname === "/api/operators") {
    const method = req.method;
    const data = loadOperators(DATA_DIR);
    if (method === "GET") {
      const allSessions = sessions.getSessions({ limit: null });
      const operatorsWithStats = calculateOperatorStats(data, allSessions);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify(
          {
            ...operatorsWithStats,
            timestamp: Date.now()
          },
          null,
          2
        )
      );
    } else if (method === "POST") {
      let body = "";
      req.on("data", (chunk) => body += chunk);
      req.on("end", () => {
        try {
          const newOp = JSON.parse(body);
          const existingIdx = data.operators.findIndex((op) => op.id === newOp.id);
          if (existingIdx >= 0) {
            data.operators[existingIdx] = { ...data.operators[existingIdx], ...newOp };
          } else {
            data.operators.push({
              ...newOp,
              createdAt: (/* @__PURE__ */ new Date()).toISOString()
            });
          }
          if (saveOperators(DATA_DIR, data)) {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, operator: newOp }));
          } else {
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Failed to save" }));
          }
        } catch (e) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Invalid JSON" }));
        }
      });
      return;
    } else {
      res.writeHead(405, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Method not allowed" }));
    }
    return;
  } else if (pathname === "/api/llm-usage") {
    const usage = getLlmUsage(PATHS.state);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(usage, null, 2));
  } else if (pathname === "/api/routing-stats") {
    const hours = parseInt(query.get("hours") || "24", 10);
    const stats = getRoutingStats(PATHS.skills, PATHS.state, hours);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(stats, null, 2));
  } else if (pathname === "/api/memory") {
    const memory = state.getMemoryStats();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ memory }, null, 2));
  } else if (pathname === "/api/privacy") {
    if (req.method === "GET") {
      const settings = loadPrivacySettings(DATA_DIR);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(settings, null, 2));
    } else if (req.method === "POST" || req.method === "PUT") {
      let body = "";
      req.on("data", (chunk) => body += chunk);
      req.on("end", () => {
        try {
          const updates = JSON.parse(body);
          const current = loadPrivacySettings(DATA_DIR);
          const merged = {
            version: current.version || 1,
            hiddenTopics: updates.hiddenTopics ?? current.hiddenTopics ?? [],
            hiddenSessions: updates.hiddenSessions ?? current.hiddenSessions ?? [],
            hiddenCrons: updates.hiddenCrons ?? current.hiddenCrons ?? [],
            hideHostname: updates.hideHostname ?? current.hideHostname ?? false
          };
          if (savePrivacySettings(DATA_DIR, merged)) {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true, settings: merged }));
          } else {
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Failed to save privacy settings" }));
          }
        } catch (e) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Invalid JSON: " + e.message }));
        }
      });
      return;
    } else {
      res.writeHead(405, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Method not allowed" }));
    }
    return;
  } else if (isJobsRoute(pathname)) {
    handleJobsRequest(req, res, pathname, query, req.method);
  } else {
    serveStatic(req, res);
  }
});
server.listen(PORT, () => {
  const profile = process.env.OPENCLAW_PROFILE;
  console.log(`\u{1F99E} OpenClaw Command Center running at http://localhost:${PORT}`);
  if (profile) {
    console.log(`   Profile: ${profile} (~/.openclaw-${profile})`);
  }
  console.log(`   Press Ctrl+C to stop`);
  setTimeout(async () => {
    console.log("[Startup] Pre-warming caches in background...");
    try {
      await Promise.all([sessions.refreshSessionsCache(), refreshTokenUsageAsync(getOpenClawDir)]);
      getSystemVitals();
      console.log("[Startup] Caches warmed.");
    } catch (e) {
      console.log("[Startup] Cache warming error:", e.message);
    }
    checkOptionalDeps();
  }, 100);
  const SESSIONS_CACHE_TTL = sessions.SESSIONS_CACHE_TTL || 6e4;
  setInterval(() => sessions.refreshSessionsCache(), SESSIONS_CACHE_TTL);
});
var sseRefreshing = false;
setInterval(() => {
  if (sseClients.size > 0 && !sseRefreshing) {
    sseRefreshing = true;
    try {
      const fullState = state.getFullState();
      broadcastSSE("update", fullState);
      broadcastSSE("heartbeat", { clients: sseClients.size, timestamp: Date.now() });
    } catch (e) {
      console.error("[SSE] Broadcast error:", e.message);
    }
    sseRefreshing = false;
  }
}, 15e3);
