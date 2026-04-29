import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import dns from "dns/promises";
import axios from "axios";
import { fileURLToPath } from "url";
import nodemailer from "nodemailer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Alerting Service
const sendAlert = async (domain: string, vulnerabilities: Vulnerability[]) => {
  const summary = vulnerabilities.map(v => `- [${v.severity.toUpperCase()}] ${v.title}`).join('\n');
  const message = `🚨 *Security Alert from SubShield AI*\n\n*Target:* ${domain}\n*Vulnerabilities Found:* ${vulnerabilities.length}\n\n*Details:*\n${summary}`;

  // 1. Slack Alert
  if (process.env.SLACK_WEBHOOK_URL) {
    try {
      await axios.post(process.env.SLACK_WEBHOOK_URL, {
        text: message,
        blocks: [
          {
            type: "section",
            text: { type: "mrkdwn", text: message }
          }
        ]
      });
      console.log(`Slack alert sent for ${domain}`);
    } catch (err: any) {
      console.error("Slack alert failed:", err.message);
    }
  }

  // 2. Email Alert
  if (process.env.ALERT_EMAIL && process.env.SMTP_HOST) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: false, 
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: '"SubShield AI" <no-reply@subshield.ai>',
        to: process.env.ALERT_EMAIL,
        subject: `[CRITICAL] Security Vulnerabilities Detected on ${domain}`,
        text: message.replace(/\*/g, ''),
        html: `
          <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee;">
            <h2 style="color: #e11d48;">Security Alert</h2>
            <p><strong>Target:</strong> ${domain}</p>
            <p><strong>Vulnerabilities Found:</strong> ${vulnerabilities.length}</p>
            <pre style="background: #f4f4f4; padding: 10px; border-radius: 5px;">${summary}</pre>
          </div>
        `
      });
      console.log(`Email alert sent to ${process.env.ALERT_EMAIL}`);
    } catch (err: any) {
      console.error("Email alert failed:", err.message);
    }
  } else if (process.env.ALERT_EMAIL) {
     console.log(`[SIMULATED EMAIL ALERT] To: ${process.env.ALERT_EMAIL}\nSubject: Vulnerabilities on ${domain}\nContent: ${summary}`);
  }
};

// Monitoring state
const watchlist = new Set<string>();
const scanHistory: any[] = [];

// Enhanced Vulnerability Checks
interface Vulnerability {
  title: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  detail: string;
  remediation: string;
}

const performAdvancedScan = async (d: string): Promise<Vulnerability[]> => {
  const vulnerabilities: Vulnerability[] = [];
  const url = `http://${d}`;
  
  try {
    const resp = await axios.get(url, { 
      timeout: 5000, 
      validateStatus: () => true,
      headers: { 'User-Agent': 'SubShield-Scanner/1.0' }
    });
    
    const headers = resp.headers;
    const body = String(resp.data).toLowerCase();

    // 1. Header Analysis
    if (!headers['content-security-policy']) {
      vulnerabilities.push({ title: "Missing CSP", severity: "medium", detail: "Content Security Policy not implemented.", remediation: "Implement CSP headers." });
    }
    if (!headers['strict-transport-security']) {
      vulnerabilities.push({ title: "Missing HSTS", severity: "high", detail: "HTTPS Strict Transport Security not enabled.", remediation: "Enable HSTS." });
    }

    // 2. Simple XSS Detection (Reflected tags/attributes in common paths if we were fuzzing, but here we check for unsafe scripts in response)
    if (body.includes('<script>eval(') || body.includes('innerHTML')) {
      vulnerabilities.push({ title: "Potential XSS Vector", severity: "medium", detail: "Unsafe use of eval() or innerHTML detected in frontend code.", remediation: "Sanitize all user inputs and avoid eval()." });
    }

    // 3. Information Disclosure
    if (body.includes('mysql_fetch_array') || body.includes('stack trace') || body.includes('debug: true')) {
      vulnerabilities.push({ title: "Debug Information Disclosure", severity: "high", detail: "Backend debug information or stack traces exposed in response.", remediation: "Disable debug mode in production." });
    }

    if (headers['server']) {
      vulnerabilities.push({ title: "Server Banner Exposure", severity: "info", detail: `Banner: ${headers['server']}`, remediation: "Hide server version." });
    }

  } catch (e: any) {
    // Unreachable
  }
  return vulnerabilities;
};

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: "*" }
  });

  app.use(express.json());

  // Scanning logic
  io.on("connection", (socket) => {
    socket.on("start-scan", async (domain: string) => {
      try {
        socket.emit("scan-log", { type: "info", message: `Initializing scan for: ${domain}` });
        const rootDomain = domain.replace(/^https?:\/\//, '').split('/')[0];
        const subdomains = ["www", "api", "dev", "test", "staging", "admin", "portal", "mail", "vpn", "remote", "blog", "shop", "status", "docs"];
        const found: string[] = [];
        
        for (const sub of subdomains) {
          const target = `${sub}.${rootDomain}`;
          socket.emit("scan-log", { type: "progress", message: `Checking ${target}...` });
          try {
             const addresses = await dns.resolve(target);
             if (addresses.length > 0) found.push(target);
          } catch (e) {}
        }

        const targetsToScan = Array.from(new Set([rootDomain, ...found]));
        const results = [];
        for (const d of targetsToScan) {
          socket.emit("scan-log", { type: "progress", message: `Auditing ${d}...` });
          const vulns = await performAdvancedScan(d);
          if (vulns.length > 0) {
            socket.emit("scan-log", { type: "warning", message: `Found ${vulns.length} vulnerabilities on ${d}` });
            await sendAlert(d, vulns);
          }
          results.push({
            id: Math.random().toString(36).substr(2, 9),
            domain: d,
            vulnerabilities: vulns,
            status: vulns.length > 0 ? (vulns.some(v => v.severity === 'high') ? 'critical' : 'vulnerable') : 'secure',
            checkedAt: new Date().toISOString()
          });
        }

        const fullScan = {
          domain: rootDomain,
          timestamp: new Date().toISOString(),
          results: results,
          stats: {
            total: targetsToScan.length,
            vulnerable: results.filter(r => r.vulnerabilities.length > 0).length,
            secure: results.filter(r => r.vulnerabilities.length === 0).length
          }
        };
        scanHistory.push(fullScan);
        socket.emit("scan-complete", fullScan);
      } catch (err: any) {
        socket.emit("scan-log", { type: "error", message: `Error: ${err.message}` });
      }
    });

    // Watchlist management
    socket.on("add-to-watchlist", (domain: string) => {
      watchlist.add(domain);
      socket.emit("watchlist-updated", Array.from(watchlist));
      socket.emit("scan-log", { type: "success", message: `Added ${domain} to continuous monitoring.` });
    });

    socket.on("remove-from-watchlist", (domain: string) => {
      watchlist.delete(domain);
      socket.emit("watchlist-updated", Array.from(watchlist));
    });

    socket.on("get-watchlist", () => {
      socket.emit("watchlist-updated", Array.from(watchlist));
    });
  });

  // BACKGROUND MONITORING SERVICE
  setInterval(async () => {
    if (watchlist.size === 0) return;
    console.log("Running periodic monitoring for watchlist...");
    
    for (const domain of watchlist) {
      const vulns = await performAdvancedScan(domain);
      if (vulns.length > 0) {
        await sendAlert(domain, vulns);
        io.emit("real-time-alert", {
          domain,
          type: "Critical Vulnerability Detected",
          count: vulns.length,
          timestamp: new Date().toISOString()
        });
      }
    }
  }, 60000); // Check every 60 seconds for demo purposes

  // Vite Integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => res.sendFile(path.join(distPath, "index.html")));
  }

  const PORT = 3000;
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

startServer();
