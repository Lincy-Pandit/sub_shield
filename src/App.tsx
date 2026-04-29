import { useState, useEffect, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { Shield, Search, LayoutDashboard, History, Bell, Settings, Terminal, ShieldAlert, CheckCircle2, AlertTriangle, ChevronRight, Activity, Clock, FileText, BrainCircuit } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import type { FullScan, LogEntry } from './types';
import { GoogleGenAI } from "@google/genai";

// --- Components ---

function MetricCard({ title, value, icon: Icon, color }: { title: string, value: string | number, icon: any, color: string }) {
  return (
    <div className="bg-[#1a1c1e] border border-white/5 p-4 rounded-lg flex items-center gap-4">
      <div className={cn("p-2 rounded-md", color)}>
        <Icon size={20} className="text-white" />
      </div>
      <div>
        <p className="text-xs text-white/40 uppercase tracking-wider font-mono">{title}</p>
        <p className="text-xl font-bold text-white font-mono">{value}</p>
      </div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'scanner' | 'reports' | 'monitoring'>('dashboard');
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [scans, setScans] = useState<FullScan[]>([]);
  const [currentScan, setCurrentScan] = useState<FullScan | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  useEffect(() => {
    const s = io();
    setSocket(s);

    s.on("scan-log", (log: Omit<LogEntry, 'timestamp'>) => {
      setLogs(prev => [...prev, { ...log, timestamp: new Date().toLocaleTimeString() }].slice(-50));
    });

    s.on("scan-complete", (fullScan: FullScan) => {
      setScans(prev => [fullScan, ...prev]);
      setCurrentScan(fullScan);
      setIsScanning(false);
      generateAiReport(fullScan);
    });

    s.on("watchlist-updated", (list: string[]) => {
      setWatchlist(list);
    });

    s.on("real-time-alert", (alert: any) => {
      setAlerts(prev => [alert, ...prev].slice(0, 10));
      // Audio or Visual indication could go here
    });

    s.emit("get-watchlist");

    return () => {
      s.disconnect();
    };
  }, []);

  const addToWatchlist = (domain: string) => {
    if (socket) socket.emit("add-to-watchlist", domain);
  };

  const removeFromWatchlist = (domain: string) => {
    if (socket) socket.emit("remove-from-watchlist", domain);
  };

  const startScan = (domain: string) => {
    if (!socket || isScanning) return;
    setLogs([]);
    setAiReport(null);
    setIsScanning(true);
    setActiveTab('scanner');
    socket.emit("start-scan", domain);
  };

  const generateAiReport = async (scanData: FullScan) => {
    setIsAnalyzing(true);
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        setAiReport("Error: GEMINI_API_KEY is not configured in the environment.");
        setIsAnalyzing(false);
        return;
      }

      const genAI = new GoogleGenAI({ apiKey });
      const model = (genAI as any).getGenerativeModel({ 
        model: "gemini-1.5-flash",
        systemInstruction: "You are an expert Cybersecurity AI Auditor. Analyze scan results and provide an executive summary, risk assessment, and clear remediation steps. Use a professional, technical tone. Format with markdown.",
      });
      
      const prompt = `Scan Results for domain: ${scanData.domain}\nTimestamp: ${scanData.timestamp}\nStats: Total targets ${scanData.stats.total}, Vulnerable ${scanData.stats.vulnerable}\nDetails: ${JSON.stringify(scanData.results)}`;
      const response = await model.generateContent(prompt);
      const text = response.response.text();
      setAiReport(text || "Analysis failed.");
    } catch (err) {
      console.error(err);
      setAiReport("Failed to generate AI report. Please check your Gemini API key.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const downloadReport = (scan: FullScan) => {
    const data = JSON.stringify(scan, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `subshield-report-${scan.domain}-${new Date().getTime()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-screen bg-[#090a0b] text-[#d1d5db] font-mono overflow-hidden">
      {/* Sidebar - Enhanced Kali Blue/Dark Theme */}
      <div className="w-64 border-r border-white/5 bg-[#0f1113] flex flex-col p-4 shadow-2xl">
        <div className="flex items-center gap-3 px-2 mb-10">
          <div className="bg-[#2d5af3] p-1.5 rounded shadow-[0_0_15px_rgba(45,90,243,0.3)]">
            <Shield size={24} className="text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight text-white">SUB<span className="text-[#2d5af3]">SHIELD</span></h1>
            <p className="text-[9px] text-[#2d5af3] font-bold uppercase tracking-widest">Kali Intelligence</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          <button 
            onClick={() => setActiveTab('dashboard')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded text-sm transition-all border border-transparent",
              activeTab === 'dashboard' ? "bg-[#2d5af3]/10 text-white border-[#2d5af3]/30" : "text-white/40 hover:bg-white/5 hover:text-white"
            )}
          >
            <LayoutDashboard size={18} />
            Dashboard
          </button>
          <button 
            onClick={() => setActiveTab('scanner')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded text-sm transition-all border border-transparent",
              activeTab === 'scanner' ? "bg-[#2d5af3]/10 text-white border-[#2d5af3]/30" : "text-white/40 hover:bg-white/5 hover:text-white"
            )}
          >
            <Search size={18} />
            Security Audit
          </button>
          <button 
            onClick={() => setActiveTab('reports')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded text-sm transition-all border border-transparent",
              activeTab === 'reports' ? "bg-[#2d5af3]/10 text-white border-[#2d5af3]/30" : "text-white/40 hover:bg-white/5 hover:text-white"
            )}
          >
            <History size={18} />
            Archived Reports
          </button>
          <button 
            onClick={() => setActiveTab('monitoring')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded text-sm transition-all border border-transparent",
              activeTab === 'monitoring' ? "bg-[#2d5af3]/10 text-white border-[#2d5af3]/30" : "text-white/40 hover:bg-white/5 hover:text-white"
            )}
          >
            <Activity size={18} />
            Watchlist
          </button>
        </nav>

        <div className="pt-4 border-t border-white/5 space-y-1">
          <button 
            onClick={() => setActiveTab('monitoring')}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-white/50 hover:bg-white/5 relative"
          >
            <Bell size={18} />
            Alerts
            {alerts.length > 0 && (
              <span className="ml-auto bg-red-500 text-white px-1.5 py-0.5 rounded-full text-[8px] font-bold animate-bounce">
                {alerts.length}
              </span>
            )}
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-white/50 hover:bg-white/5">
            <Settings size={18} />
            Settings
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b border-white/5 flex items-center justify-between px-8 bg-[#0d0f11]">
          <div className="flex items-center gap-2 text-white/40 text-sm">
            <Activity size={14} className="text-emerald-500" />
            <span className="font-mono text-xs uppercase tracking-widest">Network Status: <span className="text-emerald-500">Operational</span></span>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex -space-x-2">
                {[1, 2, 3].map(i => (
                  <div key={i} className="w-6 h-6 rounded-full border border-[#0d0f11] bg-white/10 overflow-hidden">
                    <img src={`https://i.pravatar.cc/100?u=${i}`} alt="user" className="w-full h-full grayscale opacity-50" />
                  </div>
                ))}
             </div>
             <div className="h-4 w-px bg-white/10" />
             <span className="text-xs font-mono text-white/40">ID: SEC-392-AX</span>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <MetricCard title="Total Scans" value={scans.length} icon={Shield} color="bg-[#2d5af3]/20 text-[#2d5af3]" />
                  <MetricCard title="Known Vulns" value={scans.reduce((acc, s) => acc + s.stats.vulnerable, 0)} icon={ShieldAlert} color="bg-red-500/20 text-red-500" />
                  <MetricCard title="Avg. TTL" value="1.2s" icon={Activity} color="bg-blue-500/20 text-blue-500" />
                  <MetricCard title="Monitors" value={watchlist.length} icon={Clock} color="bg-purple-500/20 text-purple-500" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="bg-[#151719] border border-white/5 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="font-bold flex items-center gap-2">
                        <History size={18} className="text-emerald-500" />
                        Recent Activity
                      </h3>
                      <button className="text-xs text-white/40 hover:text-white flex items-center gap-1 transition-colors">
                        View All <ChevronRight size={14} />
                      </button>
                    </div>
                    <div className="space-y-4">
                      {scans.length === 0 ? (
                        <div className="text-center py-12 text-white/20">
                          <Clock size={40} className="mx-auto mb-3 opacity-10" />
                          <p className="text-sm font-mono tracking-tight">No scan history found.</p>
                        </div>
                      ) : (
                        scans.slice(0, 5).map((scan, idx) => (
                          <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-white/[0.02] border border-white/5 hover:bg-white/5 transition-all group cursor-pointer">
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                "w-2 h-2 rounded-full",
                                scan.stats.vulnerable > 0 ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" : "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"
                              )} />
                              <div>
                                <p className="text-sm font-medium">{scan.domain}</p>
                                <p className="text-[10px] text-white/30 font-mono uppercase">{new Date(scan.timestamp).toLocaleString()}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-6">
                               <div className="text-right">
                                  <p className="text-[10px] text-white/30 font-mono uppercase">Issues</p>
                                  <p className={cn("text-xs font-bold", scan.stats.vulnerable > 0 ? "text-red-400" : "text-emerald-400")}>
                                    {scan.stats.vulnerable}
                                  </p>
                               </div>
                               <ChevronRight size={16} className="text-white/20 group-hover:text-emerald-500 transition-colors" />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="bg-[#151719] border border-white/5 rounded-xl p-6">
                    <h3 className="font-bold flex items-center gap-2 mb-6">
                      <AlertTriangle size={18} className="text-orange-400" />
                      Critical Threats
                    </h3>
                    <div className="flex flex-col items-center justify-center h-[300px] border border-dashed border-white/10 rounded-lg bg-white/[0.01]">
                       <div className="bg-orange-400/10 p-4 rounded-full mb-4">
                          <CheckCircle2 size={32} className="text-emerald-500" />
                       </div>
                       <p className="text-sm font-medium">System Secure</p>
                       <p className="text-xs text-white/30 text-center max-w-[200px] mt-2 italic font-serif">
                         "No immediate critical threats detected across monitored subdomains."
                       </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'scanner' && (
              <motion.div 
                key="scanner"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="space-y-6 max-w-4xl mx-auto w-full"
              >
                <div className="bg-[#151719] border border-white/5 rounded-2xl p-8 overflow-hidden relative">
                   <div className="absolute top-0 right-0 p-8 opacity-5">
                      <Terminal size={120} />
                   </div>
                   <h2 className="text-2xl font-bold mb-2">Security Audit</h2>
                   <p className="text-white/40 text-sm mb-8 max-w-lg">Input a target domain to begin a comprehensive security scan. Our AI will analyze subdomains, headers, and SSL configurations in real-time.</p>
                   
                   <form onSubmit={(e) => {
                     e.preventDefault();
                     const domain = new FormData(e.currentTarget).get('domain') as string;
                     if (domain) startScan(domain);
                   }} className="flex gap-4 mb-10">
                      <div className="flex-1 relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                        <input 
                          name="domain"
                          type="text" 
                          placeholder="target-domain.com"
                          className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all font-mono"
                          disabled={isScanning}
                          required
                        />
                      </div>
                      <button 
                        type="submit"
                        disabled={isScanning}
                        className={cn(
                          "px-8 rounded-xl font-bold transition-all flex items-center gap-2",
                          isScanning ? "bg-white/5 text-white/20 cursor-not-allowed" : "bg-[#2d5af3] text-white hover:bg-[#2d5af3]/80 active:scale-95 shadow-[0_0_15px_rgba(45,90,243,0.2)]"
                        )}
                      >
                        {isScanning ? (
                          <>
                            <Activity size={18} className="animate-spin" />
                            Auditing...
                          </>
                        ) : (
                          <>
                            <Search size={18} />
                            Launch Audit
                          </>
                        )}
                      </button>
                   </form>

                   {/* Terminal */}
                   <div className="bg-black/60 rounded-xl p-4 font-mono text-xs border border-white/5 h-[400px] flex flex-col">
                      <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-2">
                        <div className="flex gap-1.5">
                           <div className="w-2 h-2 rounded-full bg-red-500/50" />
                           <div className="w-2 h-2 rounded-full bg-orange-500/50" />
                           <div className="w-2 h-2 rounded-full bg-emerald-500/50" />
                        </div>
                        <span className="text-[10px] text-white/20 ml-2 uppercase tracking-widest">Audit Terminal v1.0.2</span>
                      </div>
                      <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar">
                        {logs.length === 0 && !isScanning && (
                          <div className="h-full flex items-center justify-center text-white/10 italic">
                             Waiting for instruction...
                          </div>
                        )}
                        {logs.map((log, i) => (
                           <div key={i} className="flex gap-3">
                              <span className="text-white/20 shrink-0">[{log.timestamp}]</span>
                              <span className={cn(
                                "select-all",
                                log.type === 'progress' && "text-blue-400",
                                log.type === 'success' && "text-emerald-400 font-bold",
                                log.type === 'warning' && "text-orange-400 font-bold",
                                log.type === 'error' && "text-red-400 font-bold underline",
                                log.type === 'info' && "text-white/60"
                              )}>
                                {log.type === 'progress' && <span className="mr-2">↯</span>}
                                {log.type === 'success' && <span className="mr-2">✓</span>}
                                {log.type === 'warning' && <span className="mr-2">!</span>}
                                {log.type === 'error' && <span className="mr-2">✘</span>}
                                {log.message}
                              </span>
                           </div>
                        ))}
                        {isScanning && (
                           <div className="flex gap-3 animate-pulse">
                              <span className="text-white/20 shrink-0">[{new Date().toLocaleTimeString()}]</span>
                              <span className="text-emerald-400">_</span>
                           </div>
                        )}
                      </div>
                   </div>
                </div>

                {/* AI Report Section after scan */}
                <AnimatePresence>
                   {(currentScan || isAnalyzing) && (
                     <motion.div
                       initial={{ opacity: 0, y: 20 }}
                       animate={{ opacity: 1, y: 0 }}
                       className="bg-[#151719] border border-white/5 rounded-2xl p-8"
                     >
                        <div className="flex items-center justify-between mb-6">
                           <h3 className="text-xl font-bold flex items-center gap-3">
                              <BrainCircuit size={24} className="text-emerald-500" />
                              AI Audit Report
                           </h3>
                           {isAnalyzing && (
                              <div className="flex items-center gap-2 text-white/40 text-xs italic font-mono">
                                 <Activity size={12} className="animate-spin" />
                                 Gemini reasoning...
                              </div>
                           )}
                        </div>

                        {isAnalyzing ? (
                           <div className="space-y-4 animate-pulse">
                              <div className="h-4 bg-white/5 rounded w-3/4" />
                              <div className="h-4 bg-white/5 rounded w-1/2" />
                              <div className="h-4 bg-white/5 rounded w-2/3" />
                           </div>
                        ) : (
                           <div className="prose prose-invert prose-sm max-w-none prose-emerald">
                              <div className="bg-black/30 p-6 rounded-xl border border-white/5 text-white/80 font-serif leading-relaxed italic whitespace-pre-wrap">
                                 {aiReport}
                              </div>
                           </div>
                        )}

                               <div className="mt-10 space-y-6">
                           {/* Network Assets Summary */}
                           <div className="bg-[#151719] border border-white/5 rounded-xl p-6">
                              <h4 className="text-[#2d5af3] font-bold text-xs uppercase tracking-widest mb-4 flex items-center gap-2">
                                <LayoutDashboard size={14} />
                                Discovered Network Assets
                              </h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {currentScan?.results.map((res, i) => (
                                  <div key={i} className="flex items-center justify-between p-3 bg-black/40 border border-white/5 rounded-lg group hover:border-[#2d5af3]/30 transition-all">
                                    <div className="flex items-center gap-2 overflow-hidden">
                                      <div className={cn(
                                        "w-1.5 h-1.5 rounded-full shrink-0",
                                        res.status === 'secure' ? "bg-emerald-500" :
                                        res.status === 'vulnerable' ? "bg-orange-500" : "bg-red-500"
                                      )} />
                                      <span className="text-[11px] font-mono truncate">{res.domain}</span>
                                    </div>
                                    <span className={cn(
                                      "text-[9px] font-mono px-1.5 py-0.5 rounded uppercase font-bold",
                                      res.status === 'secure' ? "text-emerald-500/50 bg-emerald-500/5" :
                                      res.status === 'vulnerable' ? "text-orange-500/50 bg-orange-500/5" : "text-red-500/50 bg-red-500/5"
                                    )}>
                                      {res.status}
                                    </span>
                                  </div>
                                ))}
                              </div>
                           </div>

                           <div className="bg-[#151719] border border-white/5 rounded-xl p-6 md:col-span-2">
                             <h4 className="text-[#2d5af3] font-bold text-xs uppercase tracking-widest mb-4 flex items-center gap-2">
                               <Terminal size={14} />
                               Equivalent Kali Linux CLI Commands
                             </h4>
                             <div className="bg-black/40 p-4 rounded border border-white/5 font-mono text-xs space-y-3">
                               <div>
                                 <p className="text-white/30 mb-1"># Subdomain Enumeration</p>
                                 <p className="text-emerald-500">subfinder -d {currentScan?.domain} -v</p>
                               </div>
                               <div>
                                 <p className="text-white/30 mb-1"># Header & Vuln Scan</p>
                                 <p className="text-emerald-500">nmap --script http-security-headers,http-enum -p 80,443 {currentScan?.domain}</p>
                               </div>
                               <div>
                                 <p className="text-white/30 mb-1"># Content Discovery</p>
                                 <p className="text-emerald-500">ffuf -w /usr/share/wordlists/dirb/common.txt -u http://{currentScan?.domain}/FUZZ</p>
                               </div>
                             </div>
                           </div>
                           {currentScan?.results.filter(r => r.vulnerabilities.length > 0).map((res, idx) => (
                             <div key={idx} className="bg-white/[0.02] border border-white/5 rounded-xl p-4 hover:bg-white/5 transition-all">
                                <div className="flex items-start justify-between mb-3">
                                   <div className="flex items-center gap-2">
                                      <ShieldAlert size={16} className="text-red-400" />
                                      <h4 className="font-bold text-sm">{res.domain}</h4>
                                   </div>
                                   <span className="text-[10px] bg-red-400/10 text-red-400 px-2 py-0.5 rounded font-mono uppercase font-bold">
                                      {res.status}
                                   </span>
                                </div>
                                <div className="space-y-2">
                                   {res.vulnerabilities.map((v, vIdx) => (
                                     <div key={vIdx} className="text-[11px] pb-2 border-b border-white/5 last:border-0">
                                        <p className="text-white/80 font-bold mb-1 opacity-100">{v.title}</p>
                                        <p className="text-white/40 italic">{v.detail}</p>
                                     </div>
                                   ))}
                                </div>
                             </div>
                           ))}
                        </div>
                     </motion.div>
                   )}
                </AnimatePresence>
              </motion.div>
            )}

            {activeTab === 'reports' && (
              <motion.div 
                key="reports"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                 <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold">Audit Archives</h2>
                      <p className="text-white/40 text-sm">Review previous scans and historical security trends.</p>
                    </div>
                    <button className="bg-white/5 hover:bg-white/10 px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-all border border-white/10">
                       <FileText size={16} />
                       Export All JSON
                    </button>
                 </div>

                 <div className="bg-[#151719] border border-white/5 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse">
                       <thead>
                          <tr className="bg-white/[0.02] border-b border-white/5">
                             <th className="px-6 py-4 text-[10px] font-mono text-white/30 uppercase tracking-widest">ID</th>
                             <th className="px-6 py-4 text-[10px] font-mono text-white/30 uppercase tracking-widest">Target Domain</th>
                             <th className="px-6 py-4 text-[10px] font-mono text-white/30 uppercase tracking-widest">Date</th>
                             <th className="px-6 py-4 text-[10px] font-mono text-white/30 uppercase tracking-widest">Nodes</th>
                             <th className="px-6 py-4 text-[10px] font-mono text-white/30 uppercase tracking-widest">Criticality</th>
                             <th className="px-6 py-4 text-[10px] font-mono text-white/30 uppercase tracking-widest">Action</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-white/5">
                          {scans.length === 0 ? (
                            <tr>
                               <td colSpan={6} className="px-6 py-20 text-center text-white/20 italic font-serif">
                                 Record database empty.
                               </td>
                            </tr>
                          ) : (
                            scans.map((scan, i) => (
                               <tr key={i} className="hover:bg-white/[0.02] transition-colors group">
                                  <td className="px-6 py-4 font-mono text-xs text-white/30">#S-{scan.timestamp.slice(14, 19)}</td>
                                  <td className="px-6 py-4">
                                     <div className="flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                                        <span className="text-sm font-medium">{scan.domain}</span>
                                     </div>
                                  </td>
                                  <td className="px-6 py-4 text-xs text-white/40">{new Date(scan.timestamp).toDateString()}</td>
                                  <td className="px-6 py-4 text-xs font-mono">{scan.stats.total}</td>
                                  <td className="px-6 py-4">
                                     <span className={cn(
                                       "text-[10px] px-2 py-0.5 rounded font-bold font-mono",
                                       scan.stats.vulnerable > 5 ? "bg-red-500/20 text-red-500" : 
                                       scan.stats.vulnerable > 0 ? "bg-orange-500/20 text-orange-500" : "bg-emerald-500/20 text-emerald-500"
                                     )}>
                                        {scan.stats.vulnerable > 5 ? 'CAT 5' : scan.stats.vulnerable > 0 ? 'CAT 2' : 'SECURE'}
                                     </span>
                                  </td>
                                  <td className="px-6 py-4">
                                     <button 
                                      onClick={() => {
                                        setCurrentScan(scan);
                                        setActiveTab('scanner');
                                      }}
                                      className="p-1 px-3 rounded bg-white/5 hover:bg-white/10 text-[10px] font-mono uppercase tracking-widest transition-all"
                                     >
                                        Re-analyze
                                     </button>
                                  </td>
                               </tr>
                            ))
                          )}
                       </tbody>
                    </table>
                 </div>
              </motion.div>
            )}
            {activeTab === 'monitoring' && (
              <motion.div 
                key="monitoring"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-8"
              >
                 <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-6">
                       <div className="bg-[#151719] border border-white/5 rounded-xl p-6">
                          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                             <Activity size={20} className="text-emerald-500" />
                             Continuous Monitoring Watchlist
                          </h3>
                          <form onSubmit={(e) => {
                            e.preventDefault();
                            const domain = new FormData(e.currentTarget).get('domain') as string;
                            if (domain) {
                              addToWatchlist(domain);
                              e.currentTarget.reset();
                            }
                          }} className="flex gap-2 mb-6">
                             <input 
                               name="domain"
                               type="text" 
                               placeholder="Enter domain to monitor..."
                               className="flex-1 bg-black/40 border border-white/10 rounded-lg py-2 px-4 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
                             />
                             <button type="submit" className="bg-emerald-500 text-black px-4 py-2 rounded-lg text-sm font-bold hover:bg-emerald-400">
                               Add Target
                             </button>
                          </form>

                          <div className="space-y-2">
                             {watchlist.length === 0 ? (
                               <p className="text-center py-10 text-white/20 italic text-sm">No targets being monitored.</p>
                             ) : (
                               watchlist.map(domain => (
                                 <div key={domain} className="flex items-center justify-between p-3 bg-white/[0.02] border border-white/5 rounded-lg">
                                    <div className="flex items-center gap-3">
                                       <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                       <span className="text-sm font-mono">{domain}</span>
                                    </div>
                                    <button 
                                      onClick={() => removeFromWatchlist(domain)}
                                      className="text-white/20 hover:text-red-400 transition-colors"
                                    >
                                       <Activity size={14} />
                                    </button>
                                 </div>
                               ))
                             )}
                          </div>
                       </div>
                    </div>

                    <div className="space-y-6">
                       <div className="bg-[#151719] border border-white/5 rounded-xl p-6">
                          <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-red-400">
                             <Bell size={18} />
                             Security Alerts
                          </h3>
                          <div className="space-y-3">
                             {alerts.length === 0 ? (
                               <div className="text-center py-12 text-white/10 italic text-xs">
                                  System clear. No active alerts.
                               </div>
                             ) : (
                               alerts.map((alert, i) => (
                                 <motion.div 
                                   key={i}
                                   initial={{ x: 50, opacity: 0 }}
                                   animate={{ x: 0, opacity: 1 }}
                                   className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg"
                                 >
                                    <p className="text-[10px] font-bold text-red-400 uppercase mb-1">{alert.type}</p>
                                    <p className="text-sm font-medium mb-1">{alert.domain}</p>
                                    <div className="flex items-center justify-between mt-2">
                                       <span className="text-[10px] text-white/40 font-mono">{new Date(alert.timestamp).toLocaleTimeString()}</span>
                                       <span className="text-[10px] bg-red-500 text-white px-1 rounded font-bold">{alert.count} issues</span>
                                    </div>
                                 </motion.div>
                               ))
                             )}
                          </div>
                       </div>
                    </div>
                 </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(16, 185, 129, 0.5); }
      `}} />
    </div>
  );
}
