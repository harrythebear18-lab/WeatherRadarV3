import { useState } from 'react';
import { Settings, Mail, MessageSquare, Save, Upload, Download, AlertTriangle } from 'lucide-react';

interface SettingsPanelProps {
  onClose: () => void;
}

export default function SettingsPanel({ onClose }: SettingsPanelProps) {
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [emailRecipient, setEmailRecipient] = useState('');
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [smsRecipient, setSmsRecipient] = useState('');
  const [alertThresholds, setAlertThresholds] = useState({
    highLatency: 200,
    highPacketLoss: 5,
    connectionCount: 50,
    bandwidthUsage: 10,
  });
  const [testResult, setTestResult] = useState<{ email?: boolean; sms?: boolean }>({});

  const handleSaveSettings = async () => {
    const config = {
      alerts: {
        enabled: true,
        soundEnabled: true,
        desktopNotifications: true,
        snoozeDuration: 300000,
        thresholds: alertThresholds,
        email: {
          enabled: emailEnabled,
          recipient: emailRecipient,
        },
        sms: {
          enabled: smsEnabled,
          recipient: smsRecipient,
        },
      },
    };
    
    // @ts-ignore - electronAPI is available in preload
    await window.electronAPI.saveNetConfig(config);
    alert('Settings saved!');
  };

  const handleTestEmail = async () => {
    // @ts-ignore
    const result = await window.electronAPI.testNetEmail('Test Alert', 'This is a test email from Network Monitor');
    setTestResult({ ...testResult, email: result });
  };

  const handleTestSMS = async () => {
    // @ts-ignore
    const result = await window.electronAPI.testNetSMS('Test SMS from Network Monitor');
    setTestResult({ ...testResult, sms: result });
  };

  const handleBackup = async () => {
    // @ts-ignore
    const path = await window.electronAPI.backupNetSettings();
    if (path) alert(`Settings backed up to: ${path}`);
  };

  const handleRestore = async () => {
    // In a real app, this would open a file picker
    alert('Restore functionality requires file picker implementation');
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
      <div className="bg-cyber-card border border-cyber-border rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-cyber-text flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Settings
          </h2>
          <button onClick={onClose} className="text-cyber-text hover:text-cyber-accent">
            ✕
          </button>
        </div>

        {/* Email Settings */}
        <div className="mb-6 p-4 bg-cyber-bg rounded border border-cyber-border">
          <h3 className="text-lg font-semibold text-cyber-text mb-3 flex items-center gap-2">
            <Mail className="w-4 h-4" />
            Email Alerts
          </h3>
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-cyber-text">
              <input
                type="checkbox"
                checked={emailEnabled}
                onChange={(e) => setEmailEnabled(e.target.checked)}
                className="w-4 h-4"
              />
              Enable Email Alerts
            </label>
            <input
              type="email"
              placeholder="recipient@example.com"
              value={emailRecipient}
              onChange={(e) => setEmailRecipient(e.target.value)}
              className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text"
              disabled={!emailEnabled}
            />
            <button
              onClick={handleTestEmail}
              disabled={!emailEnabled || !emailRecipient}
              className="px-4 py-2 bg-cyber-accent text-white rounded hover:bg-cyber-accent/80 disabled:opacity-50"
            >
              Test Email
            </button>
            {testResult.email !== undefined && (
              <span className={`text-sm ${testResult.email ? 'text-green-500' : 'text-red-500'}`}>
                {testResult.email ? '✓ Email sent' : '✗ Email failed'}
              </span>
            )}
          </div>
        </div>

        {/* SMS Settings */}
        <div className="mb-6 p-4 bg-cyber-bg rounded border border-cyber-border">
          <h3 className="text-lg font-semibold text-cyber-text mb-3 flex items-center gap-2">
            <MessageSquare className="w-4 h-4" />
            SMS Alerts
          </h3>
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-cyber-text">
              <input
                type="checkbox"
                checked={smsEnabled}
                onChange={(e) => setSmsEnabled(e.target.checked)}
                className="w-4 h-4"
              />
              Enable SMS Alerts
            </label>
            <input
              type="tel"
              placeholder="+1234567890"
              value={smsRecipient}
              onChange={(e) => setSmsRecipient(e.target.value)}
              className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text"
              disabled={!smsEnabled}
            />
            <button
              onClick={handleTestSMS}
              disabled={!smsEnabled || !smsRecipient}
              className="px-4 py-2 bg-cyber-accent text-white rounded hover:bg-cyber-accent/80 disabled:opacity-50"
            >
              Test SMS
            </button>
            {testResult.sms !== undefined && (
              <span className={`text-sm ${testResult.sms ? 'text-green-500' : 'text-red-500'}`}>
                {testResult.sms ? '✓ SMS sent' : '✗ SMS failed'}
              </span>
            )}
          </div>
        </div>

        {/* Alert Thresholds */}
        <div className="mb-6 p-4 bg-cyber-bg rounded border border-cyber-border">
          <h3 className="text-lg font-semibold text-cyber-text mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Alert Thresholds
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-cyber-text">High Latency (ms)</label>
              <input
                type="number"
                value={alertThresholds.highLatency}
                onChange={(e) => setAlertThresholds({ ...alertThresholds, highLatency: Number(e.target.value) })}
                className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text"
              />
            </div>
            <div>
              <label className="text-sm text-cyber-text">Packet Loss (%)</label>
              <input
                type="number"
                value={alertThresholds.highPacketLoss}
                onChange={(e) => setAlertThresholds({ ...alertThresholds, highPacketLoss: Number(e.target.value) })}
                className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text"
              />
            </div>
            <div>
              <label className="text-sm text-cyber-text">Connection Count</label>
              <input
                type="number"
                value={alertThresholds.connectionCount}
                onChange={(e) => setAlertThresholds({ ...alertThresholds, connectionCount: Number(e.target.value) })}
                className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text"
              />
            </div>
            <div>
              <label className="text-sm text-cyber-text">Bandwidth (MB/s)</label>
              <input
                type="number"
                value={alertThresholds.bandwidthUsage}
                onChange={(e) => setAlertThresholds({ ...alertThresholds, bandwidthUsage: Number(e.target.value) })}
                className="w-full bg-cyber-bg border border-cyber-border rounded px-3 py-2 text-cyber-text"
              />
            </div>
          </div>
        </div>

        {/* Backup/Restore */}
        <div className="mb-6 p-4 bg-cyber-bg rounded border border-cyber-border">
          <h3 className="text-lg font-semibold text-cyber-text mb-3">Backup & Restore</h3>
          <div className="flex gap-3">
            <button
              onClick={handleBackup}
              className="flex items-center gap-2 px-4 py-2 bg-cyber-accent text-white rounded hover:bg-cyber-accent/80"
            >
              <Download className="w-4 h-4" />
              Backup Settings
            </button>
            <button
              onClick={handleRestore}
              className="flex items-center gap-2 px-4 py-2 bg-cyber-secondary text-white rounded hover:bg-cyber-secondary/80"
            >
              <Upload className="w-4 h-4" />
              Restore Settings
            </button>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            onClick={handleSaveSettings}
            className="flex items-center gap-2 px-6 py-3 bg-cyber-accent text-white rounded-lg hover:bg-cyber-accent/80 font-semibold"
          >
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
