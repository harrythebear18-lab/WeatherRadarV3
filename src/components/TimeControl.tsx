import { TimeControlState } from '../types';
import { formatFrameTime, formatFrameDate } from '../api/rainviewer';
import { Play, Pause, SkipBack, SkipForward, Radar, Satellite, Clock, Radio } from 'lucide-react';

interface TimeControlProps {
  timeControl: TimeControlState;
  isLive: boolean;
  onPlayPause: () => void;
  onFrameChange: (index: number) => void;
  onSpeedChange: (speed: number) => void;
  onFrameTypeChange: (type: 'radar' | 'satellite') => void;
  onGoLive: () => void;
}

const SPEEDS = [
  { label: '0.5x', value: 1000 },
  { label: '1x', value: 500 },
  { label: '2x', value: 250 },
  { label: '4x', value: 100 },
];

export default function TimeControl({
  timeControl,
  isLive,
  onPlayPause,
  onFrameChange,
  onSpeedChange,
  onFrameTypeChange,
  onGoLive,
}: TimeControlProps) {
  const { frames, currentFrameIndex, playState, speed, frameType } = timeControl;
  const currentFrame = frames[currentFrameIndex];
  const isNowcast = currentFrameIndex >= (frames.length - 3);

  return (
    <div className="bg-cyber-panel border-t border-cyber-border px-4 py-2.5">
      <div className="flex items-center gap-3">
        {/* Frame type toggle */}
        <div className="flex items-center gap-1 bg-cyber-bg rounded border border-cyber-border p-0.5">
          <button
            onClick={() => onFrameTypeChange('radar')}
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-all ${
              frameType === 'radar' ? 'bg-cyber-accent/15 text-cyber-accent' : 'text-cyber-text-dim hover:text-cyber-text'
            }`}
          >
            <Radar size={12} />
            <span>Radar</span>
          </button>
          <button
            onClick={() => onFrameTypeChange('satellite')}
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-all ${
              frameType === 'satellite' ? 'bg-cyber-accent/15 text-cyber-accent' : 'text-cyber-text-dim hover:text-cyber-text'
            }`}
          >
            <Satellite size={12} />
            <span>Satellite</span>
          </button>
        </div>

        {/* LIVE button */}
        <button
          onClick={onGoLive}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-bold border transition-all ${
            isLive
              ? 'bg-cyber-danger/15 border-cyber-danger/50 text-cyber-danger'
              : 'bg-cyber-bg border-cyber-border text-cyber-text-dim hover:text-cyber-danger hover:border-cyber-danger/30'
          }`}
        >
          <Radio size={12} className={isLive ? 'animate-pulse-glow' : ''} />
          <span>LIVE</span>
        </button>

        {/* Playback controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => onFrameChange(Math.max(0, currentFrameIndex - 1))}
            disabled={currentFrameIndex === 0}
            className="p-1.5 rounded text-cyber-text-dim hover:text-cyber-accent hover:bg-cyber-border transition-all disabled:opacity-30"
          >
            <SkipBack size={14} />
          </button>
          <button
            onClick={onPlayPause}
            className="p-2 rounded bg-cyber-accent/10 text-cyber-accent hover:bg-cyber-accent/20 transition-all"
          >
            {playState === 'playing' ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            onClick={() => onFrameChange(Math.min(frames.length - 1, currentFrameIndex + 1))}
            disabled={currentFrameIndex === frames.length - 1}
            className="p-1.5 rounded text-cyber-text-dim hover:text-cyber-accent hover:bg-cyber-border transition-all disabled:opacity-30"
          >
            <SkipForward size={14} />
          </button>
        </div>

        {/* Timeline scrubber */}
        <div className="flex-1 relative">
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={Math.max(0, frames.length - 1)}
              value={currentFrameIndex}
              onChange={(e) => onFrameChange(Number(e.target.value))}
              className="flex-1 h-1 bg-cyber-border rounded-full appearance-none cursor-pointer weather-slider"
              style={{
                background: `linear-gradient(to right, #00ffcc 0%, #00ffcc ${(currentFrameIndex / Math.max(1, frames.length - 1)) * 100}%, #1a2332 ${(currentFrameIndex / Math.max(1, frames.length - 1)) * 100}%, #1a2332 100%)`,
              }}
            />
          </div>
          {/* Frame markers */}
          <div className="flex justify-between mt-1 px-0.5">
            {frames.length > 0 && (
              <>
                <span className="text-[9px] text-cyber-text-dim">{formatFrameTime(frames[0].time)}</span>
                <span className="text-[9px] text-cyber-text-dim">{formatFrameTime(frames[Math.floor(frames.length / 2)].time)}</span>
                <span className="text-[9px] text-cyber-text-dim">{formatFrameTime(frames[frames.length - 1].time)}</span>
              </>
            )}
          </div>
        </div>

        {/* Speed control */}
        <div className="flex items-center gap-1 bg-cyber-bg rounded border border-cyber-border p-0.5">
          {SPEEDS.map((s) => (
            <button
              key={s.value}
              onClick={() => onSpeedChange(s.value)}
              className={`px-1.5 py-0.5 rounded text-[10px] transition-all ${
                speed === s.value ? 'bg-cyber-accent/15 text-cyber-accent' : 'text-cyber-text-dim hover:text-cyber-text'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Current frame info */}
        <div className="flex items-center gap-2 min-w-[140px] justify-end">
          {currentFrame && (
            <div className="text-right">
              <div className="flex items-center gap-1 text-xs text-cyber-text">
                <Clock size={10} className="text-cyber-accent" />
                <span>{formatFrameDate(currentFrame.time)}</span>
                <span className="text-cyber-accent">{formatFrameTime(currentFrame.time)}</span>
              </div>
              {isNowcast ? (
                <div className="text-[9px] text-cyber-warning">FORECAST</div>
              ) : isLive ? (
                <div className="text-[9px] text-cyber-danger flex items-center gap-1 justify-end">
                  <div className="w-1 h-1 rounded-full bg-cyber-danger animate-pulse" />
                  LATEST
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
