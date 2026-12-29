"use client";

import { REVEAL_ROOT_MARGIN } from "./tokens";

/**
 * One IntersectionObserver for every reveal on the page.
 *
 * The obvious implementation gives each `<Reveal>` its own observer. A page
 * with thirty reveals then holds thirty observers, each with its own
 * callback and its own entry list. One shared observer costs the same for
 * one element as for a hundred, and the browser batches all of its
 * callbacks into a single task.
 *
 * Nothing here reads layout. `IntersectionObserver` computes intersection
 * off the main thread and hands us the answer; we never call
 * `getBoundingClientRect`, and there is no scroll handler anywhere in this
 * file. Elements are unobserved the moment they fire, so a settled page
 * observes nothing at all.
 */

type RevealCallback = () => void;

const callbacks = new WeakMap<Element, RevealCallback>();
let observer: IntersectionObserver | null = null;

function getObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === "undefined") return null;
  if (observer) return observer;

  observer = new IntersectionObserver(
    (entries, self) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const run = callbacks.get(entry.target);
        // Reveals are one-shot: stop watching before running the callback so
        // a re-entrant render cannot queue a second notification.
        self.unobserve(entry.target);
        callbacks.delete(entry.target);
        run?.();
      }
    },
    { rootMargin: REVEAL_ROOT_MARGIN, threshold: 0 }
  );

  return observer;
}

/**
 * Watch `el` and call `onReveal` once, the first time any part of it is in
 * view. Returns a cleanup function.
 *
 * If the browser has no IntersectionObserver, `onReveal` runs immediately —
 * content appearing without the animation is always the right failure.
 */
export function observeReveal(el: Element, onReveal: RevealCallback): () => void {
  const io = getObserver();

  if (!io) {
    onReveal();
    return () => undefined;
  }

  callbacks.set(el, onReveal);
  io.observe(el);

  return () => {
    callbacks.delete(el);
    io.unobserve(el);
  };
}
