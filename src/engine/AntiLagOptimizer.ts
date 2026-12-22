export interface AntiLagStats {
  lagSpikesDetected: number;
  mitigationActive: boolean;
  currentFps: number;
  throttleLevel: number; // 0 = normal, 1 = light mitigation, 2 = aggressive mitigation
}

/**
 * Anti-Lag Circuit Breaker & Performance Guardian (Inspired by AntiRedstoneLag v2).
 * Monitors frame rates and automatically throttles non-critical background simulations
 * (distant NPC AI stride, particle counts, shadow updates) when frame drops occur,
 * protecting the player from micro-stutters and freezes without altering core combat.
 */
export class AntiLagOptimizer {
  private lagSpikesDetected = 0;
  private mitigationActive = false;
  private throttleLevel = 0;
  private lowFpsConsecutiveFrames = 0;

  public evaluateFrame(fps: number, frameTimeMs: number): AntiLagStats {
    if (fps < 45 || frameTimeMs > 22.0) {
      this.lowFpsConsecutiveFrames++;
      if (this.lowFpsConsecutiveFrames >= 6) {
        this.lagSpikesDetected++;
        this.mitigationActive = true;
        this.throttleLevel = fps < 30 ? 2 : 1;
      }
    } else if (fps > 56 && frameTimeMs < 15.0) {
      this.lowFpsConsecutiveFrames = Math.max(0, this.lowFpsConsecutiveFrames - 2);
      if (this.lowFpsConsecutiveFrames === 0) {
        this.mitigationActive = false;
        this.throttleLevel = 0;
      }
    }

    return {
      lagSpikesDetected: this.lagSpikesDetected,
      mitigationActive: this.mitigationActive,
      currentFps: fps,
      throttleLevel: this.throttleLevel,
    };
  }

  public getThrottleLevel(): number {
    return this.throttleLevel;
  }
}
