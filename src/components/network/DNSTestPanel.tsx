import { useState } from 'react';
import { Globe, Play, Clock } from 'lucide-react';

interface DNSTestResult {
  server: string;
  ip: string;
  latency: number;
  success: boolean;
  timestamp: number;
}

export default function DNSTestPanel() {
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<DNSTestResult[]>([]);
  const [customServers, setCustomServers] = useState('');

  const handleRunDefaultTest = async () => {
    setIsRunning(true);
    try {
      // @ts-ignore
      const testResults = await window.electronAPI.runDNSTest();
      setResults(testResults);
    } catch (error) {
      console.error('DNS test failed:', error);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunCustomTest = async () => {
    const servers = customServers.split(',').map(s => s.trim()).filter(s => s);
    if (servers.length === 0) return;
    
    setIsRunning(true);
    try {
      // @ts-ignore
      const testResults = await window.electronAPI.runCustomDNSTest(servers);
      setResults(testResults);
    } catch (error) {
      console.error('DNS test failed:', error);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="bg-cyber-card border border-cyber-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-cyber-text flex items-center gap-2">
          <Globe className="w-5 h-5" />
          DNS Performance Test
        </h3>
      </div>

      <div className="space-y-4">
        <div className="flex gap-3">
          <button
            onClick={handleRunDefaultTest}
            disabled={isRunning}
            className="flex items-center gap-2 px-4 py-2 bg-cyber-accent text-white rounded hover:bg-cyber-accent/80 disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            Test Default DNS
          </button>
        </div>

        <div className="flex gap-3">
          <input
            type="text"
            placeholder="Custom DNS servers (comma-separated)"
            value={customServers}
            onChange={(e) => setCustomServers(e.target.value)}
            className="flex-1 bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text"
          />
          <button
            onClick={handleRunCustomTest}
            disabled={isRunning || !customServers}
            className="px-4 py-2 bg-cyber-secondary text-white rounded hover:bg-cyber-secondary/80 disabled:opacity-50"
          >
            Test Custom
          </button>
        </div>

        {results.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-cyber-text">
              <thead>
                <tr className="border-b border-cyber-border">
                  <th className="text-left py-2">Server</th>
                  <th className="text-left py-2">IP Address</th>
                  <th className="text-left py-2">Latency</th>
                  <th className="text-left py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {results.map((result, index) => (
                  <tr key={index} className="border-b border-cyber-border/50">
                    <td className="py-2">{result.server}</td>
                    <td className="py-2">{result.ip}</td>
                    <td className="py-2 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {result.latency.toFixed(1)}ms
                    </td>
                    <td className="py-2">
                      <span className={`px-2 py-1 rounded text-xs ${
                        result.success 
                          ? 'bg-green-500/20 text-green-400' 
                          : 'bg-red-500/20 text-red-400'
                      }`}>
                        {result.success ? '✓ Success' : '✗ Failed'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
