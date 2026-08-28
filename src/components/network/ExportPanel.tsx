import { useState } from 'react';
import { Download, FileText, Database } from 'lucide-react';

export default function ExportPanel() {
  const [exporting, setExporting] = useState<string | null>(null);

  const handleExportOutageHistory = async (format: 'csv' | 'json') => {
    setExporting('outage-' + format);
    try {
      // @ts-ignore
      const path = await window.electronAPI.exportNetOutageHistory(format);
      if (path) alert(`Outage history exported to: ${path}`);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed');
    } finally {
      setExporting(null);
    }
  };

  const handleExportConnectionLogs = async (format: 'csv' | 'json') => {
    setExporting('connections-' + format);
    try {
      // @ts-ignore
      const path = await window.electronAPI.exportNetConnectionLogs(format);
      if (path) alert(`Connection logs exported to: ${path}`);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed');
    } finally {
      setExporting(null);
    }
  };

  const handleGenerateReport = async () => {
    setExporting('report');
    try {
      // @ts-ignore
      const path = await window.electronAPI.generateNetHealthReport();
      if (path) alert(`Health report generated: ${path}`);
    } catch (error) {
      console.error('Report generation failed:', error);
      alert('Report generation failed');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="bg-cyber-card border border-cyber-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-cyber-text flex items-center gap-2">
          <Download className="w-5 h-5" />
          Export Data
        </h3>
      </div>

      <div className="space-y-4">
        {/* Outage History Export */}
        <div className="p-4 bg-cyber-bg rounded border border-cyber-border">
          <h4 className="text-sm font-semibold text-cyber-text mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Outage History
          </h4>
          <div className="flex gap-2">
            <button
              onClick={() => handleExportOutageHistory('csv')}
              disabled={exporting?.startsWith('outage')}
              className="px-3 py-2 bg-cyber-accent text-white rounded hover:bg-cyber-accent/80 disabled:opacity-50 text-sm"
            >
              Export CSV
            </button>
            <button
              onClick={() => handleExportOutageHistory('json')}
              disabled={exporting?.startsWith('outage')}
              className="px-3 py-2 bg-cyber-secondary text-white rounded hover:bg-cyber-secondary/80 disabled:opacity-50 text-sm"
            >
              Export JSON
            </button>
          </div>
        </div>

        {/* Connection Logs Export */}
        <div className="p-4 bg-cyber-bg rounded border border-cyber-border">
          <h4 className="text-sm font-semibold text-cyber-text mb-3 flex items-center gap-2">
            <Database className="w-4 h-4" />
            Connection Logs
          </h4>
          <div className="flex gap-2">
            <button
              onClick={() => handleExportConnectionLogs('csv')}
              disabled={exporting?.startsWith('connections')}
              className="px-3 py-2 bg-cyber-accent text-white rounded hover:bg-cyber-accent/80 disabled:opacity-50 text-sm"
            >
              Export CSV
            </button>
            <button
              onClick={() => handleExportConnectionLogs('json')}
              disabled={exporting?.startsWith('connections')}
              className="px-3 py-2 bg-cyber-secondary text-white rounded hover:bg-cyber-secondary/80 disabled:opacity-50 text-sm"
            >
              Export JSON
            </button>
          </div>
        </div>

        {/* Health Report */}
        <div className="p-4 bg-cyber-bg rounded border border-cyber-border">
          <h4 className="text-sm font-semibold text-cyber-text mb-3">Health Report</h4>
          <button
            onClick={handleGenerateReport}
            disabled={exporting === 'report'}
            className="px-3 py-2 bg-cyber-accent text-white rounded hover:bg-cyber-accent/80 disabled:opacity-50 text-sm"
          >
            Generate Report
          </button>
        </div>
      </div>
    </div>
  );
}
