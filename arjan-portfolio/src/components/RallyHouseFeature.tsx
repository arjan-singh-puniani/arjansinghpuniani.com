"use client";

import Link from "next/link";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import styles from "./RallyHouseFeature.module.css";

function Arrow() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function RallyHouseFeature() {
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [filmMode, setFilmMode] = useState<"auto" | "play" | "pause">("auto");
  const [filmPlaying, setFilmPlaying] = useState(false);
  const [filmFailed, setFilmFailed] = useState(false);
  const film = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const playLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const video = film.current;
    if (!video || playing) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    let visible = false;
    function sync() {
      if (!video) return;
      const permitted = filmMode === "play" || (filmMode === "auto" && !reduced.matches && !saveData);
      if (visible && !document.hidden && permitted) void video.play().catch(() => setFilmPlaying(false));
      else video.pause();
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: 0.15 });
    observer.observe(video);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, [filmMode, playing]);

  function enterClub(event: MouseEvent<HTMLAnchorElement>) {
    // Touch play uses the whole viewport so the game never competes with page scrolling.
    if (window.matchMedia("(pointer: coarse), (max-width: 800px)").matches || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setLoaded(false);
    setPlaying(true);
    stage.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function leaveClub() {
    setPlaying(false);
    setFilmMode("pause");
    playLink.current?.focus({ preventScroll: true });
  }

  return <section className={styles.feature} id="rally-house" aria-labelledby="rally-house-title">
    <div className={styles.inner}>
      <div className={styles.heading}>
        <div>
          <h2 id="rally-house-title">Rally <em>House.</em></h2>
          <p className={styles.promise}>A little world. A game you can play.</p>
        </div>
        <div className={styles.invitation}>
          <p>Walk into the club. Challenge a member.<br />Take your place on court.</p>
          <a ref={playLink} className={styles.play} href="/rally-house/index.html" onClick={enterClub}>Play Rally House <Arrow /></a>
        </div>
      </div>

      <div className={`${styles.stage} ${playing ? styles.live : ""}`} ref={stage}>
        {playing ? <>
          <iframe ref={frame} src="/rally-house/index.html" title="Play Rally House" allow="fullscreen" allowFullScreen aria-describedby="rally-house-inputs" onLoad={() => { setLoaded(true); frame.current?.focus({ preventScroll: true }); }} />
          {!loaded && <p className={styles.loading} role="status">Opening your club…</p>}
        </> : <video ref={film} muted loop playsInline preload="none" poster="/rally-house/media/playground-poster-20261207.webp" aria-label="Recorded Rally House gameplay: Championship tennis and the miniature clubhouse" onPlay={() => setFilmPlaying(true)} onPause={() => setFilmPlaying(false)} onError={() => setFilmFailed(true)}>
          <source src="/rally-house/media/playground-gameplay-20261207.mp4" type="video/mp4" />
          <track kind="captions" src="/rally-house/media/playground-gameplay-20261207.vtt" srcLang="en" label="Scene descriptions" />
        </video>}
      </div>

      <div className={styles.transport}>
        <p>{playing ? "Your club is live." : "Actual gameplay. Your turn next."}</p>
        <div>
          {playing ? <>
            <a href="/rally-house/index.html" target="_blank" rel="noreferrer">Open full screen <Arrow /></a>
            <button onClick={leaveClub}>Back to the film</button>
          </> : <>
            <button disabled={filmFailed} onClick={() => setFilmMode(filmPlaying ? "pause" : "play")} aria-label={filmPlaying ? "Pause gameplay film" : "Play gameplay film"}>
              <svg viewBox="0 0 20 20" aria-hidden="true">{filmPlaying ? <path d="M6 4h3v12H6zm5 0h3v12h-3z" /> : <path d="m6 3 10 7-10 7z" />}</svg>
              {filmPlaying ? "Pause film" : "Watch film"}
            </button>
            <Link href="/playground/rally-house">How to play <Arrow /></Link>
          </>}
        </div>
      </div>
      {filmFailed && !playing && <p role="status">The film couldn’t load. You can still enter the club with Play Rally House.</p>}

      <div className={styles.bottom}>
        <p id="rally-house-inputs">{playing ? <><strong>Club:</strong> click to walk. <strong>Court:</strong> arrows or WASD to move, Space to swing.</> : <>A miniature club, Championship tennis and a world to make your own. Built for the browser. <a href="/rally-house/assets/characters/CREDITS.html">Game art credits</a></>}</p>
        <Link href="#more-experiments">More experiments <Arrow /></Link>
      </div>
    </div>
  </section>;
}
