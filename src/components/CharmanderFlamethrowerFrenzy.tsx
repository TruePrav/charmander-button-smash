"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";

/**
 * Charmander's Flamethrower Frenzy
 * Quick 10s button‑mash game with controller + keyboard support.
 * - Press A / Cross on a gamepad, or SPACE on keyboard, as fast as you can.
 * - Progress bar fills with a fiery gradient + flame sprites.
 * - Tracks current score, high score, timer, and detects rising‑edge presses.
 * - Music plays for the full duration and continues after game ends for dramatic effect.
 * - Clean, single‑file component; drop into any React/Next/Tailwind project.
 */
export default function CharmanderFlamethrowerFrenzy() {
  // Game state
  const DURATION_MS = 10_000; // 10 seconds
  const [timeLeft, setTimeLeft] = useState(0);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0); // Start with 0 for consistent SSR
  const [status, setStatus] = useState<"idle" | "running" | "done">("idle");
  const [isClient, setIsClient] = useState(false); // Track if we're on client
  const [finalScore, setFinalScore] = useState(0); // Track the final score for the popup
  const [isNewHighScore, setIsNewHighScore] = useState(false); // Track if this was a new high score


  // Gamepad
  const rafRef = useRef<NodeJS.Timeout | null>(null);
  const lastButtonPressedRef = useRef(false);
  const activeGamepadIndexRef = useRef<number | null>(null);
  const currentScoreRef = useRef(0); // Track current score for timer access
  const audioRef = useRef<HTMLAudioElement | null>(null); // Audio element reference

  // Keyboard (SPACE) rising‑edge tracking
  const spaceDownRef = useRef(false);

  // Derived progress [0..1]
  const progress = Math.min(1, score / 200); // Tune target presses for full bar

  // Set client flag and load high score from localStorage on mount
  useEffect(() => {
    setIsClient(true);
    // Load high score from localStorage on component mount
    const saved = localStorage.getItem('charmander-high-score');
    if (saved) {
      const parsedScore = parseInt(saved, 10);
      setHighScore(parsedScore);
    }
    
    // Initialize audio element
    audioRef.current = new Audio('/Pokemon-track.mp3');
    audioRef.current.loop = false; // Don't loop, just play once
    audioRef.current.volume = 0.7; // Set volume to 70%
  }, []);

  // Save high score to localStorage whenever it changes (only on client)
  useEffect(() => {
    if (isClient && typeof window !== 'undefined') {
      localStorage.setItem('charmander-high-score', highScore.toString());
    }
  }, [highScore, isClient]);

  // Update the ref whenever score changes
  useEffect(() => {
    currentScoreRef.current = score;
  }, [score]);

  useEffect(() => {
    const onConnect = (e: GamepadEvent) => {
      if (activeGamepadIndexRef.current == null) {
        activeGamepadIndexRef.current = e.gamepad.index;
      }
    };
    const onDisconnect = (e: GamepadEvent) => {
      if (activeGamepadIndexRef.current === e.gamepad.index) {
        activeGamepadIndexRef.current = null;
      }
    };
    window.addEventListener("gamepadconnected", onConnect as EventListener);
    window.addEventListener("gamepaddisconnected", onDisconnect as EventListener);

    // Attempt to grab already‑connected pads (Chrome requires a user gesture to poll)
    const pads = navigator.getGamepads?.() || [];
    for (const p of pads) {
      if (p && activeGamepadIndexRef.current == null) {
        activeGamepadIndexRef.current = p.index;
      }
    }

    // Keyboard handlers
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        if (!spaceDownRef.current) {
          spaceDownRef.current = true;
          if (status === "running") incrementScore();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") spaceDownRef.current = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      window.removeEventListener("gamepadconnected", onConnect as EventListener);
      window.removeEventListener("gamepaddisconnected", onDisconnect as EventListener);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [status]);

  const incrementScore = () => setScore((s) => s + 1);

  const startGame = useCallback(() => {
    if (status === "running") return;
    setScore(0);
    setFinalScore(0);
    setIsNewHighScore(false);
    setStatus("running");
    setTimeLeft(DURATION_MS);
    lastButtonPressedRef.current = false;
    
    // Start/restart the music!
    if (audioRef.current) {
      audioRef.current.pause(); // Stop any currently playing audio
      audioRef.current.currentTime = 0; // Reset to beginning
      audioRef.current.play().catch(e => console.log('Audio play failed:', e));
    }
    
    // Start the timer
    const timer = setInterval(() => {
      setTimeLeft((prevTime) => {
        const newTime = prevTime - 100;
        if (newTime <= 0) {
          clearInterval(timer);
          // Use the ref to get the current score
          const finalScore = currentScoreRef.current;
          endGame(finalScore);
          return 0;
        }
        return newTime;
      });
    }, 100);
    
    // Store the timer ID to clear it if needed
    rafRef.current = timer;
  }, [status]);

    const endGame = useCallback((finalScore?: number) => {
    setStatus("done");
    
    // Don't stop the music - let it play to completion!
    // The ending of the sound goes well with the end of the game
    
    // Use the passed finalScore or fall back to current state
    const scoreToUse = finalScore !== undefined ? finalScore : score;
    
    // Set the final score for the popup
    setFinalScore(scoreToUse);
    
         // Check if this is a new high score before updating
     const wasNewHighScore = scoreToUse > highScore;
     setIsNewHighScore(wasNewHighScore);
     
     // Ensure we capture the current score before updating high score
     setHighScore((currentHighScore) => {
      const newHighScore = Math.max(currentHighScore, scoreToUse);
      console.log(`Game ended! Score: ${scoreToUse}, Old High: ${currentHighScore}, New High: ${newHighScore}`);
      // Also save to localStorage immediately
      if (isClient && typeof window !== 'undefined') {
        localStorage.setItem('charmander-high-score', newHighScore.toString());
        console.log(`Saved to localStorage: ${newHighScore}`);
      }
      return newHighScore;
    });
    
         if (rafRef.current) {
        clearInterval(rafRef.current);
        rafRef.current = null;
      }
   }, [score, highScore, isClient]);



  const pollGamepad = useCallback(() => {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const idx = activeGamepadIndexRef.current;
    const pad = idx != null ? pads[idx] : null;
    if (!pad) return;



    // Xbox controller button mapping:
    // Button 0: A (South) - Start/Score
    // Button 1: B (East) - Close popup/Start game
    // Button 9: Start - Start
    const aButton = Boolean(pad.buttons?.[0]?.pressed);
    const bButton = Boolean(pad.buttons?.[1]?.pressed);
    const startButton = Boolean(pad.buttons?.[9]?.pressed);
    
    // Start game with A button or START button when idle
    if ((aButton || startButton) && status === "idle") {
      startGame();
    }
    
    // Handle B button on score screen
    if (bButton && status === "done") {
      setStatus("idle");
      setFinalScore(0);
      setIsNewHighScore(false);
    }
    
    // Start new game with A button from score screen
    if (aButton && status === "done") {
      startGame();
    }
    
    // Score with A button when running
    if (aButton && !lastButtonPressedRef.current && status === "running") {
      incrementScore();
    }
    lastButtonPressedRef.current = aButton;
  }, [status, startGame]);

  // Poll gamepad continuously to detect start button presses
  useEffect(() => {
    const interval = setInterval(() => {
      pollGamepad();
    }, 16); // ~60fps
    
    return () => clearInterval(interval);
  }, [pollGamepad]);

  // Fancy fiery background using CSS gradients + emoji sprites overlay
  const fireWidth = `${Math.floor(progress * 100)}%`;

  return (
    <div className="min-h-screen w-full bg-neutral-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-4xl">
        {/* Header */}
        <div className="text-center mb-8">
          {/* Play Logo */}
          <div className="flex justify-center mb-8">
            <Image 
              src="/play-logo.png" 
              alt="Play Logo" 
              width={240}
              height={240}
              className="w-48 h-48 sm:w-56 sm:h-56 md:w-64 md:h-64 object-contain"
              priority
            />
          </div>
          
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Charmander&apos;s <span className="text-orange-400">Flamethrower Frenzy</span>
          </h1>
          <p className="text-sm text-neutral-300 mt-2">
            Press <kbd className="px-1.5 py-0.5 bg-neutral-800 rounded border border-neutral-700">START</kbd> or <kbd className="px-1.5 py-0.5 bg-neutral-800 rounded border border-neutral-700">A</kbd> on controller to begin, then mash <kbd className="px-1.5 py-0.5 bg-neutral-800 rounded border border-neutral-700">A</kbd> to score! On score screen: <kbd className="px-1.5 py-0.5 bg-neutral-800 rounded border border-neutral-700">B</kbd> to close, <kbd className="px-1.5 py-0.5 bg-neutral-800 rounded border border-neutral-700">A</kbd> to restart. Keyboard: <kbd className="px-1.5 py-0.5 bg-neutral-800 rounded border border-neutral-700">SPACE</kbd>.
          </p>
        </div>

        {/* Status / Scores */}
        <div className="grid grid-cols-3 gap-4 mb-8 text-center">
          <div className={`rounded-2xl bg-neutral-900 p-6 border border-neutral-800 transition-all duration-300 ${status === "running" ? "scale-110 shadow-lg shadow-orange-500/20" : ""}`}>
            <div className="text-sm uppercase text-neutral-400 mb-2">Time Left</div>
            <div className={`font-bold tabular-nums ${status === "running" ? "text-4xl" : "text-3xl"}`}>{(timeLeft/1000).toFixed(1)}s</div>
          </div>
          <div className={`rounded-2xl bg-neutral-900 p-6 border border-neutral-800 transition-all duration-300 ${status === "running" ? "scale-110 shadow-lg shadow-orange-500/20" : ""}`}>
            <div className="text-sm uppercase text-neutral-400 mb-2">Score</div>
            <div className={`font-bold tabular-nums ${status === "running" ? "text-4xl" : "text-3xl"}`}>{score}</div>
          </div>
          <div className={`rounded-2xl bg-neutral-900 p-6 border border-neutral-800 transition-all duration-300 ${status === "running" ? "scale-110 shadow-lg shadow-orange-500/20" : ""}`}>
            <div className="text-sm uppercase text-neutral-400 mb-2">High Score</div>
            <div className={`font-bold tabular-nums ${status === "running" ? "text-4xl" : "text-3xl"}`}>{highScore}</div>
          </div>
        </div>

        {/* Progress / Flames with Charmander */}
        <div className="flex items-center gap-12 mb-8">
          {/* Charmander Character - Only show when game is running */}
          {status === "running" && (
            <div className="flex-shrink-0">
              <div className="relative">
                {/* Charmander GIF */}
                <Image 
                  src="/charmander.gif" 
                  alt="Charmander" 
                  width={320}
                  height={320}
                  className="w-80 h-80 object-contain"
                  priority
                />
                
                
              </div>
            </div>
          )}

          {/* Progress Bar */}
          <div className="flex-1 relative h-48 rounded-2xl overflow-hidden border border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950">
            {/* Fire fill */}
            <div
              className="h-full transition-[width] duration-100 ease-linear"
              style={{
                width: fireWidth,
                background:
                  "linear-gradient(180deg, rgba(255,210,64,1) 0%, rgba(255,140,0,1) 40%, rgba(220,38,38,1) 100%)",
                boxShadow: "inset 0 0 20px rgba(255,140,0,0.6), 0 0 30px rgba(255,80,0,0.35)",
              }}
            />
            {/* Flame sprites overlay */}
            <div
              className="absolute inset-0 pointer-events-none mix-blend-screen opacity-70"
              style={{
                backgroundImage:
                  "repeating-linear-gradient( to right, transparent 0 18px, rgba(255,255,255,0.08) 18px 19px), radial-gradient(closest-side, rgba(255,255,255,0.15), rgba(0,0,0,0) 70%), url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"80\" height=\"40\"><text x=\"0\" y=\"28\" font-size=\"28\">🔥</text></svg>')",
                backgroundSize: `auto, 40px 40px, 80px 40px`,
                backgroundPosition: `0 0, 0 0, 0 0`,
                backgroundRepeat: "repeat, repeat, repeat",
              }}
            />
          </div>
        </div>

        {/* Score Popup - Show when game is done */}
        {status === "done" && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-6">
            <div className={`relative bg-gradient-to-br from-neutral-900 to-neutral-950 rounded-3xl p-12 border-2 shadow-2xl transform animate-in zoom-in-95 duration-300 ${
              isNewHighScore 
                ? 'border-yellow-400 shadow-yellow-400/30' 
                : 'border-orange-500 shadow-orange-500/30'
            }`}>
              {/* Close button */}
              <button
                onClick={() => setStatus("idle")}
                className="absolute top-4 right-4 text-neutral-400 hover:text-white transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
              
              {/* Score Display */}
              <div className="text-center">
                                 {isNewHighScore && (
                   <div className="mb-6">
                     <div className="text-yellow-400 text-3xl font-extrabold animate-pulse flex items-center justify-center gap-3">
                       🏆 NEW HIGH SCORE! 🏆
                     </div>
                     <div className="text-yellow-300 text-lg mt-2 animate-pulse">
                       Congratulations! You&apos;re on fire! 🔥
                     </div>
                   </div>
                 )}
                
                                 <div className="mb-6">
                   <div className="text-neutral-300 text-lg mb-2">Final Score</div>
                   <div className={`text-8xl font-extrabold tracking-tight ${
                     isNewHighScore ? 'text-yellow-400' : 'text-orange-400'
                   }`}>
                     {finalScore}
                   </div>
                 </div>
                
                {/* High Score Display */}
                <div className="text-neutral-400 text-lg">
                  <span className="text-neutral-500">High Score: </span>
                  <span className="font-semibold text-neutral-300">{highScore}</span>
                </div>
                
                {/* Controller Instructions */}
                <div className="mt-6 text-sm text-neutral-400">
                  <p>🎮 <kbd className="px-2 py-1 bg-neutral-800 rounded border border-neutral-700">B</kbd> to close • <kbd className="px-2 py-1 bg-neutral-800 rounded border border-neutral-700">A</kbd> to restart</p>
                </div>
              </div>
            </div>
          </div>
        )}

                {/* Controls */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={startGame}
            className="px-5 py-2.5 rounded-xl font-semibold bg-orange-500 hover:bg-orange-600 active:bg-orange-700 shadow-lg shadow-orange-500/25 disabled:opacity-50"
            disabled={status === "running"}
          >
            {status === "running" ? "Go!" : "Start (10s)"}
          </button>
          <button
            onClick={() => {
              setStatus("idle");
              setScore(0);
              setTimeLeft(0);
              lastButtonPressedRef.current = false;
              
              // Stop the music when explicitly resetting
              if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
              }
              
              if (rafRef.current) clearInterval(rafRef.current);
              rafRef.current = null;
            }}
            className="px-4 py-2 rounded-xl font-medium bg-neutral-800 hover:bg-neutral-700 border border-neutral-700"
          >
            Reset
          </button>
        </div>

        {/* Mobile Touch Button - Only show when game is running */}
        {status === "running" && (
          <div className="mt-8 text-center">
            <div className="text-sm text-neutral-400 mb-3">
              💥 Mobile/Touch: Tap the button below to score!
            </div>
            <button
              onClick={incrementScore}
              className="w-48 h-48 rounded-full bg-gradient-to-br from-yellow-400 via-orange-500 to-red-600 text-white font-extrabold text-2xl shadow-2xl shadow-orange-500/50 hover:shadow-orange-500/70 active:scale-95 transition-all duration-150 border-4 border-white/20 hover:border-white/40"
              style={{
                backgroundSize: '200% 200%',
                animation: 'pulse 1.5s ease-in-out infinite alternate'
              }}
            >
              SMASH<br />HERE!
            </button>
          </div>
        )}

        {/* Help / Mapping */}
        <div className="mt-8 text-sm text-neutral-300 space-y-2">
          <p>Detected gamepad: {activeGamepadIndexRef.current != null ? `#${activeGamepadIndexRef.current}` : "None"}. Press START or A to begin, A to score. Score screen: B to close, A to restart.</p>
          <p>💡 <strong>Mobile/Touch:</strong> Use the big &quot;SMASH HERE!&quot; button above when the game is running!</p>

        </div>
      </div>
    </div>
  );
}
