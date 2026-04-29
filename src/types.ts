export interface Vulnerability {
  title: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  detail: string;
  remediation: string;
}

export interface ScanResult {
  id: string;
  domain: string;
  vulnerabilities: Vulnerability[];
  status: 'secure' | 'vulnerable' | 'critical' | 'unreachable';
  checkedAt: string;
}

export interface FullScan {
  domain: string;
  timestamp: string;
  results: ScanResult[];
  stats: {
    total: number;
    vulnerable: number;
    secure: number;
  };
}

export interface LogEntry {
  type: 'info' | 'progress' | 'success' | 'warning' | 'error';
  message: string;
  timestamp: string;
}
