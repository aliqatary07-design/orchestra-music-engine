import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Pause,
  Play,
  Sliders,
  Terminal,
  Volume2,
} from "lucide-react";
import {
  COMPARISON_ROWS,
  DEMO_TRACKS,
  FAQS,
  INTEGRATION_TABS,
  LAST_UPDATED,
  PALETTES,
  PRESETS,
  RELEASE_URL,
  REPO_URL,
  STAGE_ROWS,
} from "./data";

gsap.registerPlugin(ScrollTrigger);

export function LandingPage() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [activeTab, setActiveTab] = useState(INTEGRATION_TABS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // 1. Top scroll progress indicator (scrubbed to page scroll)
        gsap.to(".scroll-progress-bar", {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top top",
            end: "bottom bottom",
            scrub: true,
          },
        });

        // 2. Orchestrated Hero Entrance Timeline (transform + opacity only)
        const heroTl = gsap.timeline({
          defaults: { ease: "power3.out", duration: 0.85 },
        });

        heroTl
          .from(".hero-stagger", {
            y: 26,
            opacity: 0,
            stagger: 0.1,
            clearProps: "transform",
          })
          .from(
            ".hero-visual",
            {
              y: 32,
              opacity: 0,
              scale: 0.985,
              duration: 1.0,
              clearProps: "transform",
            },
            "-=0.55"
          );

        // 3. Scrubbed 3D Acoustic Stage parallax & depth cue
        gsap.fromTo(
          ".stage-image",
          { yPercent: -6, scale: 1.04 },
          {
            yPercent: 6,
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: ".stage-showcase",
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          }
        );

        // 4. Batched staggered reveals for cards & table rows
        ScrollTrigger.batch(".batch-reveal", {
          start: "top 88%",
          once: true,
          onEnter: (elements) => {
            gsap.from(elements, {
              y: 22,
              opacity: 0,
              duration: 0.7,
              stagger: 0.08,
              ease: "power2.out",
              clearProps: "transform",
            });
          },
        });
      });
    },
    { scope: containerRef }
  );

  const handleTabSwitch = contextSafe((nextId: string) => {
    if (nextId === activeTab) return;
    setActiveTab(nextId);
    gsap.fromTo(
      ".tab-panel-anim",
      { y: 8, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.28, ease: "power2.out", clearProps: "transform" }
    );
  });

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  const toggleTrack = (trackId: string, opusUrl: string, aacUrl: string) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (playingTrackId === trackId) {
      audio.pause();
      setPlayingTrackId(null);
      return;
    }

    const supportsOpus = audio.canPlayType('audio/webm; codecs="opus"') !== "";
    audio.src = supportsOpus ? opusUrl : aacUrl;
    audio.play().catch(() => {
      setPlayingTrackId(null);
    });
    setPlayingTrackId(trackId);
  };

  const currentTab =
    INTEGRATION_TABS.find((t) => t.id === activeTab) ?? INTEGRATION_TABS[0];

  return (
    <div ref={containerRef} className="min-h-screen bg-[#111110] text-[#F2EFE9]">
      <audio
        ref={audioRef}
        onEnded={() => setPlayingTrackId(null)}
        preload="none"
      />

      {/* Scroll Progress Hairline */}
      <div
        aria-hidden="true"
        className="scroll-progress-bar fixed top-0 left-0 right-0 z-50 h-[2px] origin-left scale-x-0 bg-[#E5A93C]"
      />

      {/* Sticky Editorial Header */}
      <header className="sticky top-0 z-40 border-b border-[#262523] bg-[#111110]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <a
            href="#top"
            className="flex items-center gap-3 text-sm font-medium tracking-tight text-[#F2EFE9]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              fill="none"
              className="h-8 w-8 shrink-0"
            >
              <rect x="2" y="2" width="60" height="60" rx="14" fill="#171614" stroke="#2C2A27" strokeWidth="2" />
              <path d="M12 44C12 32.954 20.954 24 32 24C43.046 24 52 32.954 52 44" stroke="#E5A93C" strokeOpacity="0.35" strokeWidth="2.25" strokeLinecap="round" />
              <path d="M17.5 44C17.5 35.992 23.992 29.5 32 29.5C40.008 29.5 46.5 35.992 46.5 44" stroke="#E5A93C" strokeOpacity="0.68" strokeWidth="2.25" strokeLinecap="round" />
              <path d="M23 44C23 39.029 27.029 35 32 35C36.971 35 41 39.029 41 44" stroke="#E5A93C" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="22" y1="47" x2="22" y2="42" stroke="#9E9A91" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="27" y1="47" x2="27" y2="29" stroke="#F2EFE9" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="32" y1="49" x2="32" y2="14" stroke="#E5A93C" strokeWidth="3" strokeLinecap="round" />
              <line x1="37" y1="47" x2="37" y2="29" stroke="#F2EFE9" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="42" y1="47" x2="42" y2="42" stroke="#9E9A91" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="32" cy="14" r="2.75" fill="#F6C96E" />
            </svg>
            <span>Orchestra Music Engine</span>
            <span className="hidden rounded-[3px] border border-[#262523] px-1.5 py-0.5 font-mono text-[11px] text-[#9E9A91] sm:inline-block">
              v1.0.0
            </span>
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm text-[#9E9A91] md:flex">
            <a href="#architecture" className="transition-colors hover:text-[#F2EFE9]">
              Architecture
            </a>
            <a href="#acoustic-stage" className="transition-colors hover:text-[#F2EFE9]">
              Acoustic Stage
            </a>
            <a href="#palettes" className="transition-colors hover:text-[#F2EFE9]">
              Palettes
            </a>
            <a href="#comparison" className="transition-colors hover:text-[#F2EFE9]">
              Comparison
            </a>
            <a href="#faq" className="transition-colors hover:text-[#F2EFE9]">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-[4px] border border-[#262523] px-3 py-1.5 text-xs font-medium text-[#F2EFE9] transition-colors hover:border-[#3e3c38] hover:bg-[#171614] sm:inline-flex"
            >
              GitHub
              <ArrowUpRight className="h-3.5 w-3.5 text-[#9E9A91]" />
            </a>
            <a
              href="./studio.html"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#E5A93C] px-3.5 py-1.5 text-xs font-semibold text-[#111110] transition-opacity hover:opacity-90"
            >
              <Sliders className="h-3.5 w-3.5" />
              Open Studio DAW
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        {/* HERO SECTION */}
        <section className="border-b border-[#262523] pt-16 pb-20 md:pt-24 md:pb-28">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <p className="hero-stagger mb-5 font-mono text-xs uppercase tracking-[0.14em] text-[#E5A93C]">
                  Offline Web Audio Orchestra · MIT License
                </p>
                <h1 className="hero-stagger font-display text-5xl leading-[1.02] text-[#F2EFE9] sm:text-6xl lg:text-[4.5rem]">
                  Sampled orchestral scoring for code and motion graphics.
                </h1>
              </div>

              <div className="lg:col-span-5">
                <p className="hero-stagger max-w-[60ch] text-base leading-relaxed text-[#9E9A91]">
                  <strong className="font-medium text-[#F2EFE9]">Orchestra Music Engine</strong> is an
                  offline, 100% API-free Web Audio orchestra and motion-graphic music engine. It turns a
                  compact ~180-token <code className="text-[#F2EFE9]">ScorePlan</code> into deterministic,
                  bar-synced compositions using real sampled instruments—with zero raw oscillators and zero
                  runtime cloud dependencies.
                </p>

                <div className="hero-stagger mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href="./studio.html"
                    className="inline-flex items-center gap-2 rounded-[4px] bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#111110] transition-opacity hover:opacity-90"
                  >
                    Launch Studio DAW
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#quickstart"
                    className="inline-flex items-center gap-2 rounded-[4px] border border-[#262523] bg-[#171614] px-5 py-2.5 text-sm font-medium text-[#F2EFE9] transition-colors hover:border-[#3e3c38]"
                  >
                    <Terminal className="h-4 w-4 text-[#E5A93C]" />
                    CLI &amp; MCP Quickstart
                  </a>
                </div>
              </div>
            </div>

            {/* Hero Visual & Demo Tracks Strip */}
            <div className="hero-visual mt-14 overflow-hidden rounded-[6px] border border-[#262523] bg-[#171614]">
              <div className="relative aspect-[21/9] w-full overflow-hidden border-b border-[#262523] bg-[#0b0c10]">
                <img
                  src="./assets/hero-banner.webp"
                  alt="Orchestra Music Engine acoustic waveform and studio console banner"
                  fetchPriority="high"
                  decoding="async"
                  className="h-full w-full object-cover object-center opacity-90"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111110] via-transparent to-transparent opacity-70" />
              </div>

              <div className="grid grid-cols-1 divide-y divide-[#262523] md:grid-cols-2 md:divide-x md:divide-y-0">
                {DEMO_TRACKS.map((track) => {
                  const isPlaying = playingTrackId === track.id;
                  return (
                    <div
                      key={track.id}
                      className="flex items-center justify-between gap-4 px-6 py-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-sm font-medium text-[#F2EFE9]">
                          <Volume2 className="h-4 w-4 text-[#E5A93C]" />
                          {track.title}
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-[#9E9A91]">{track.meta}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleTrack(track.id, track.opusUrl, track.aacUrl)}
                        className="inline-flex shrink-0 items-center gap-2 rounded-[4px] border border-[#262523] bg-[#111110] px-3.5 py-2 text-xs font-medium text-[#F2EFE9] transition-colors hover:border-[#E5A93C]"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="h-3.5 w-3.5 text-[#E5A93C]" />
                            Pause Demo
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 text-[#E5A93C]" />
                            Listen Demo
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ARCHITECTURE & FOUR-LAYER RULE */}
        <section id="architecture" className="border-b border-[#262523] py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 className="display-serif text-3xl text-[#F2EFE9] sm:text-4xl">
                  What is Orchestra Music Engine?
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#9E9A91]">
                  Built on Samuel Adler&apos;s orchestration principles and Berklee&apos;s Four-Layer Rule, the
                  engine strictly separates <strong className="text-[#F2EFE9]">Musical Direction</strong>{" "}
                  from <strong className="text-[#F2EFE9]">Orchestral Performance</strong>.
                </p>
                <dl className="mt-8 space-y-4 border-t border-[#262523] pt-6 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#9E9A91]">Tempo Range</dt>
                    <dd className="font-mono text-[#F2EFE9]">60–150 BPM</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9E9A91]">Track Duration</dt>
                    <dd className="font-mono text-[#F2EFE9]">15–180 sec</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9E9A91]">Peak Ceiling</dt>
                    <dd className="font-mono text-[#F2EFE9]">&lt;= -1.0 dBTP</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9E9A91]">Last Updated</dt>
                    <dd className="font-mono text-[#F2EFE9]">{LAST_UPDATED}</dd>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-8">
                <div className="batch-reveal mb-8 overflow-hidden rounded-[6px] border border-[#262523] bg-[#171614] p-4">
                  <img
                    src="./assets/pipeline.svg"
                    alt="Deterministic Web Audio pipeline from ScorePlan JSON to mastered WAV and embed.js"
                    className="w-full"
                  />
                </div>

                <div className="grid grid-cols-1 gap-px border border-[#262523] bg-[#262523] sm:grid-cols-2">
                  <article className="batch-reveal bg-[#111110] p-6">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">
                      1. Foundation (Bass &amp; Kick)
                    </h3>
                    <p className="mt-2 text-sm text-[#9E9A91]">
                      Locks <code className="text-[#F2EFE9]">drone</code> (MIDI 28–43) and{" "}
                      <code className="text-[#F2EFE9]">epic_drums</code> on Beat 1, with fifth/octave
                      motion and scalar approach tones into the next bar.
                    </p>
                  </article>

                  <article className="batch-reveal bg-[#111110] p-6">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">
                      2. Harmonic Pad (Sustain Bed)
                    </h3>
                    <p className="mt-2 text-sm text-[#9E9A91]">
                      Sustains harmony across <code className="text-[#F2EFE9]">piano</code>,{" "}
                      <code className="text-[#F2EFE9]">full_strings</code> (MIDI 60–84), and{" "}
                      <code className="text-[#F2EFE9]">brass</code> so sections flow with zero dead air.
                    </p>
                  </article>

                  <article className="batch-reveal bg-[#111110] p-6">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">
                      3. Rhythmic Groove &amp; Pulse
                    </h3>
                    <p className="mt-2 text-sm text-[#9E9A91]">
                      Combines <code className="text-[#F2EFE9]">light_perc</code>,{" "}
                      <code className="text-[#F2EFE9]">pizzicato</code>, and{" "}
                      <code className="text-[#F2EFE9]">ostinato_strings</code> with anti-clutter
                      8th-note caps above 115 BPM.
                    </p>
                  </article>

                  <article className="batch-reveal bg-[#111110] p-6">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">
                      4. Lead &amp; SATB Opera Choir
                    </h3>
                    <p className="mt-2 text-sm text-[#9E9A91]">
                      Pairs Call &amp; Response motifs in <code className="text-[#F2EFE9]">piano</code>{" "}
                      and <code className="text-[#F2EFE9]">cello</code> with 4-part{" "}
                      <code className="text-[#F2EFE9]">voiceLeadSATB</code> choir counterpoint.
                    </p>
                  </article>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3D ACOUSTIC STAGE & SATB */}
        <section id="acoustic-stage" className="stage-showcase border-b border-[#262523] py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="overflow-hidden rounded-[6px] border border-[#262523] bg-[#171614]">
                  <img
                    src="./assets/stage-3d.webp"
                    alt="3D Acoustic Orchestral Stage showing Front, Mid, and Back row depth pre-delay"
                    loading="lazy"
                    decoding="async"
                    className="stage-image w-full object-cover will-change-transform"
                  />
                </div>
              </div>

              <div className="lg:col-span-5">
                <h2 className="display-serif text-3xl text-[#F2EFE9] sm:text-4xl">
                  How does the 3-Row Acoustic Stage work?
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#9E9A91]">
                  Instead of placing every instrument in a flat stereo field, the engine models physical
                  hall depth using row-specific pre-delay, early reflections (<code className="text-[#F2EFE9]">11–31 ms</code>),
                  per-bar <code className="text-[#F2EFE9]">expressionGain</code> swells, and subtle{" "}
                  <code className="text-[#F2EFE9]">tanh</code> analog warmth before a -2.0 dB brickwall limiter.
                </p>

                <div className="mt-8 divide-y divide-[#262523] border-y border-[#262523]">
                  {STAGE_ROWS.map((item) => (
                    <div key={item.row} className="batch-reveal py-4">
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm font-semibold text-[#F2EFE9]">{item.row}</span>
                        <span className="font-mono text-xs text-[#E5A93C]">{item.preDelay}</span>
                      </div>
                      <p className="mt-1 font-mono text-xs text-[#9E9A91]">{item.instruments}</p>
                      <p className="mt-1.5 text-xs text-[#9E9A91]">{item.role}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PALETTES & PRESETS */}
        <section id="palettes" className="border-b border-[#262523] py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="display-serif text-3xl text-[#F2EFE9] sm:text-4xl">
                Which sound palettes and presets are included?
              </h2>
              <p className="mt-3 text-sm text-[#9E9A91]">
                Every palette maps musical roles to real sampled Soundfonts cached locally under{" "}
                <code className="text-[#F2EFE9]">.cache/soundfonts/</code>.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
              {PALETTES.map((palette) => (
                <article
                  key={palette.id}
                  className="batch-reveal rounded-[6px] border border-[#262523] bg-[#171614] p-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-mono text-sm font-semibold text-[#E5A93C]">
                      --palette {palette.id}
                    </h3>
                    <span className="font-mono text-[11px] text-[#9E9A91]">
                      {palette.licenseNotes}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-[#F2EFE9]">{palette.bestFor}</p>
                  <p className="mt-2 font-mono text-xs leading-relaxed text-[#9E9A91]">
                    {palette.timbres}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-12 overflow-x-auto rounded-[6px] border border-[#262523]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-[#262523] bg-[#171614] text-xs uppercase tracking-wider text-[#9E9A91]">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Preset ID</th>
                    <th className="px-5 py-3.5 font-medium">Title</th>
                    <th className="px-5 py-3.5 font-medium">Character</th>
                    <th className="px-5 py-3.5 font-medium">Tempo / Key</th>
                    <th className="px-5 py-3.5 font-medium">Default Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262523]">
                  {PRESETS.map((preset) => (
                    <tr key={preset.id} className="batch-reveal hover:bg-[#171614]/60">
                      <td className="px-5 py-3.5 font-mono text-xs text-[#E5A93C]">{preset.id}</td>
                      <td className="px-5 py-3.5 font-medium text-[#F2EFE9]">{preset.name}</td>
                      <td className="px-5 py-3.5 text-[#9E9A91]">{preset.subtitle}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#F2EFE9]">
                        {preset.bpm} BPM · {preset.key}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#9E9A91]">
                        {preset.durationSec}s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* COMPARISON TABLE (GEO EXTRACTABILITY) */}
        <section id="comparison" className="border-b border-[#262523] py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="display-serif text-3xl text-[#F2EFE9] sm:text-4xl">
                How does it compare to raw oscillators and cloud music APIs?
              </h2>
              <p className="mt-3 text-sm text-[#9E9A91]">
                Orchestra Music Engine bridges the gap between deterministic browser audio and
                expressive studio instrumentation.
              </p>
            </div>

            <div className="mt-10 overflow-x-auto rounded-[6px] border border-[#262523]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-[#262523] bg-[#171614] text-xs uppercase tracking-wider text-[#9E9A91]">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Dimension</th>
                    <th className="px-5 py-3.5 font-medium text-[#E5A93C]">Orchestra Music Engine</th>
                    <th className="px-5 py-3.5 font-medium">Raw Web Audio Oscillators</th>
                    <th className="px-5 py-3.5 font-medium">Cloud AI Music APIs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262523]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.dimension} className="batch-reveal">
                      <td className="px-5 py-4 font-medium text-[#F2EFE9]">{row.dimension}</td>
                      <td className="px-5 py-4 text-[#F2EFE9]">{row.orchestraEngine}</td>
                      <td className="px-5 py-4 text-[#9E9A91]">{row.rawOscillators}</td>
                      <td className="px-5 py-4 text-[#9E9A91]">{row.cloudMusicApis}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* CLI, MCP & EMBED QUICKSTART */}
        <section id="quickstart" className="border-b border-[#262523] py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 className="display-serif text-3xl text-[#F2EFE9] sm:text-4xl">
                  How do I render or integrate it?
                </h2>
                <p className="mt-3 text-sm text-[#9E9A91]">
                  Run headless renders from your terminal, expose <code className="text-[#F2EFE9]">generate_music</code>{" "}
                  over MCP stdio, or embed offline audio directly into single-file HTML motion graphics.
                </p>

                <div className="mt-6 flex flex-col gap-2">
                  {INTEGRATION_TABS.map((tab) => {
                    const selected = tab.id === activeTab;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleTabSwitch(tab.id)}
                        className={`flex items-center justify-between rounded-[4px] border px-4 py-3 text-left text-sm transition-colors ${
                          selected
                            ? "border-[#E5A93C] bg-[#171614] text-[#F2EFE9]"
                            : "border-[#262523] bg-[#111110] text-[#9E9A91] hover:text-[#F2EFE9]"
                        }`}
                      >
                        <span className="font-medium">{tab.label}</span>
                        <span className="font-mono text-[11px] text-[#E5A93C]">
                          {selected ? "Active" : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-8">
                <div
                  className="tab-panel-anim rounded-[6px] border border-[#262523] bg-[#171614] p-6"
                >
                  <div className="flex items-start justify-between gap-4 border-b border-[#262523] pb-4">
                    <p className="text-sm text-[#9E9A91]">{currentTab.description}</p>
                    <button
                      type="button"
                      onClick={() => handleCopy(currentTab.id, currentTab.code)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border border-[#262523] bg-[#111110] px-3 py-1.5 text-xs font-medium text-[#F2EFE9] transition-colors hover:border-[#E5A93C]"
                    >
                      {copiedId === currentTab.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#E5A93C]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#9E9A91]" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="mt-4 overflow-x-auto font-mono text-xs leading-relaxed text-[#F2EFE9]">
                    <code>{currentTab.code}</code>
                  </pre>
                </div>

                <div className="mt-6 overflow-hidden rounded-[6px] border border-[#262523] bg-[#171614] p-5">
                  <img
                    src="./assets/waveform.svg"
                    alt="Mastered stereo audio waveform output"
                    className="mx-auto w-full max-w-2xl"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ SECTION (MATCHES JSON-LD FAQPage) */}
        <section id="faq" className="py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 className="display-serif text-3xl text-[#F2EFE9] sm:text-4xl">
                  Frequently asked questions
                </h2>
                <p className="mt-3 text-sm text-[#9E9A91]">
                  Direct technical answers covering offline execution, SATB vocal rules, and Soundfont
                  licensing.
                </p>
              </div>

              <div className="divide-y divide-[#262523] border-y border-[#262523] lg:col-span-8">
                {FAQS.map((faq) => (
                  <article key={faq.question} className="batch-reveal py-6">
                    <h3 className="text-base font-semibold text-[#F2EFE9]">{faq.question}</h3>
                    <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-[#9E9A91]">
                      {faq.answer}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#262523] bg-[#111110] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-xs text-[#9E9A91] sm:flex-row sm:items-center">
          <div>
            <span className="font-medium text-[#F2EFE9]">Orchestra Music Engine</span> · MIT
            License · Tracks generated locally from sample libraries (verify Soundfont terms for
            commercial releases).
          </div>
          <div className="flex items-center gap-5">
            <a href="./studio.html" className="hover:text-[#F2EFE9]">
              Studio DAW
            </a>
            <a href={RELEASE_URL} target="_blank" rel="noreferrer" className="hover:text-[#F2EFE9]">
              Release v1.0.0
            </a>
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-[#F2EFE9]">
              GitHub Repository
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
