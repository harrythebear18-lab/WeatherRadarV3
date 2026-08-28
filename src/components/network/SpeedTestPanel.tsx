import { useState } from 'react';
import { Gauge, Activity, Download, Upload, Clock } from 'lucide-react';

interface SpeedTestResult {
  downloadSpeed: number;
  uploadSpeed: number;
  latency: number;
  jitter: number;
  timestamp: number;
}

export default function SpeedTestPanel() {
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<SpeedTestResult | null>(null);

  const handleRunSpeedTest = async () => {
    setIsRunning(true);
    setProgress(0);
    setResult(null);

    try {
      console.log('Starting speed test...');
      // @ts-ignore
      const testResult = await window.electronAPI.runSpeedTest();
      console.log('Speed test result:', testResult);
      setResult(testResult);
    } catch (error) {
      console.error('Speed test failed:', error);
      alert('Speed test failed: ' + (error as Error).message);
    } finally {
      setIsRunning(false);
      setProgress(0);
    }
  };

  return (
    <div className="bg-cyber-card border border-cyber-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-cyber-text flex items-center gap-2">
          <Gauge className="w-5 h-5" />
          Speed Test
        </h3>
        <button
          onClick={handleRunSpeedTest}
          disabled={isRunning}
          className="px-4 py-2 bg-cyber-accent text-white rounded hover:bg-cyber-accent/80 disabled:opacity-50"
        >
          {isRunning ? 'Running...' : 'Run Test'}
        </button>
      </div>

      {isRunning && (
        <div className="mb-4">
          <div className="w-full bg-cyber-bg rounded-full h-2">
            <div
              className="bg-cyber-accent h-2 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-sm text-cyber-text mt-2">{progress.toFixed(0)}% Complete</p>
        </div>
      )}

      {result && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-cyber-bg p-4 rounded border border-cyber-border">
            <div className="flex items-center gap-2 text-cyber-text mb-2">
              <Download className="w-4 h-4 text-cyber-accent" />
              <span className="text-sm">Download</span>
            </div>
            <p className="text-2xl font-bold text-cyber-text">{result.downloadSpeed.toFixed(2)}</p>
            <p className="text-xs text-cyber-text/60">Mbps</p>
          </div>
          <div className="bg-cyber-bg p-4 rounded border border-cyber-border">
            <div className="flex items-center gap-2 text-cyber-text mb-2">
              <Upload className="w-4 h-4 text-cyber-accent" />
              <span className="text-sm">Upload</span>
            </div>
            <p className="text-2xl font-bold text-cyber-text">{result.uploadSpeed.toFixed(2)}</p>
            <p className="text-xs text-cyber-text/60">Mbps</p>
          </div>
          <div className="bg-cyber-bg p-4 rounded border border-cyber-border">
            <div className="flex items-center gap-2 text-cyber-text mb-2">
              <Clock className="w-4 h-4 text-cyber-accent" />
              <span className="text-sm">Latency</span>
            </div>
            <p className="text-2xl font-bold text-cyber-text">{result.latency.toFixed(0)}</p>
            <p className="text-xs text-cyber-text/60">ms</p>
          </div>
          <div className="bg-cyber-bg p-4 rounded border border-cyber-border">
            <div className="flex items-center gap-2 text-cyber-text mb-2">
              <Activity className="w-4 h-4 text-cyber-accent" />
              <span className="text-sm">Jitter</span>
            </div>
            <p className="text-2xl font-bold text-cyber-text">{result.jitter.toFixed(0)}</p>
            <p className="text-xs text-cyber-text/60">ms</p>
          </div>
        </div>
      )}
    </div>
  );
}
