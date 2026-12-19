"use client";

import { useEffect, useRef } from "react";

export function ConceptFilm() {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const film = ref.current;
    if (!film) return;
    const showPoster = () => {
      if (film.readyState === 0 && film.paused) {
        film.poster = "/images/neurotechnology/seizefreeze/concept-film-poster.webp";
      }
    };
    if (!("IntersectionObserver" in window)) {
      showPoster();
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        showPoster();
      }
    }, { rootMargin: "400px" });
    observer.observe(film);
    return () => observer.disconnect();
  }, []);

  return <video ref={ref} className="sf-video" controls playsInline preload="none" aria-describedby="sf-film-context">
    <source src="/video/seizefreeze-concept-film.mp4" type="video/mp4" />
    <a href="/video/seizefreeze-concept-film.mp4">Open the concept film</a>
  </video>;
}
