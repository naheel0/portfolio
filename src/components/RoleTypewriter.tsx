'use client';

import { useEffect, useState } from 'react';

interface RoleTypewriterProps {
  roles: string[];
}

const TYPING_SPEED = 50;
const DELETING_SPEED = 30;
const PAUSE_DURATION = 2000;
const INITIAL_DELAY = 0;
const LOOP = true;

/**
 * RoleTypewriter — ReactBits "TextType" adapted without gsap.
 * The only gsap usage (cursor blink) is replaced with a CSS animation,
 * keeping the bundle footprint identical to before.
 */
export default function RoleTypewriter({ roles }: RoleTypewriterProps) {
  const list = roles.length > 0 ? roles : ["Full Stack Developer", ".NET Developer", "React Developer", "Web Developer"];
  // Start from the first role so the H2 carries real text in the server-rendered
  // HTML. Crawlers and no-JS visitors get "Full Stack Developer" instead of an
  // empty span; the typing animation then continues from that same string.
  const first = list[0] ?? '';
  const [displayedText, setDisplayedText] = useState(first);
  const [currentCharIndex, setCurrentCharIndex] = useState(first.length);
  const [isDeleting, setIsDeleting] = useState(false);
  const [currentTextIndex, setCurrentTextIndex] = useState(0);
  // Hold the animation until after the first paint. The component re-renders on
  // every tick (30–50ms), and doing that while the browser is still painting
  // LCP pushes the largest paint later. Deferring keeps the animation visually
  // identical but moves it off the critical path.
  const [started, setStarted] = useState(false);
  const textArray = list;

  useEffect(() => {
    let cancelled = false;
    const start = () => { if (!cancelled) setStarted(true); };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return; // static text is the accessible behaviour

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (h: number) => void;
    };

    if (typeof w.requestIdleCallback === 'function') {
      const handle = w.requestIdleCallback(start, { timeout: 1800 });
      return () => {
        cancelled = true;
        if (typeof w.cancelIdleCallback === 'function') w.cancelIdleCallback(handle);
      };
    }

    const timer = window.setTimeout(start, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!started) return;
    let timeout: ReturnType<typeof setTimeout>;

    const currentText = textArray[currentTextIndex];

    const executeTypingAnimation = () => {
      if (isDeleting) {
        if (displayedText === '') {
          setIsDeleting(false);
          if (currentTextIndex === textArray.length - 1 && !LOOP) {
            return;
          }
          setCurrentTextIndex((prev) => (prev + 1) % textArray.length);
          setCurrentCharIndex(0);
          timeout = setTimeout(() => {}, PAUSE_DURATION);
        } else {
          timeout = setTimeout(() => {
            setDisplayedText((prev) => prev.slice(0, -1));
          }, DELETING_SPEED);
        }
      } else {
        if (currentCharIndex < currentText.length) {
          timeout = setTimeout(() => {
            setDisplayedText((prev) => prev + currentText[currentCharIndex]);
            setCurrentCharIndex((prev) => prev + 1);
          }, TYPING_SPEED);
        } else if (textArray.length >= 1) {
          if (!LOOP && currentTextIndex === textArray.length - 1) return;
          timeout = setTimeout(() => {
            setIsDeleting(true);
          }, PAUSE_DURATION);
        }
      }
    };

    if (currentCharIndex === 0 && !isDeleting && displayedText === '') {
      timeout = setTimeout(executeTypingAnimation, INITIAL_DELAY);
    } else {
      executeTypingAnimation();
    }

    return () => clearTimeout(timeout);
    // Intentionally not depending on textArray, which is a fresh array each
    // render; the roles list is fixed for the life of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    started,
    currentCharIndex,
    displayedText,
    isDeleting,
    currentTextIndex,
  ]);

  return (
    <h2 className="typewriter hero-fade-up" style={{ animationDelay: '0s' }}>
      <span className="texttype-text">{displayedText}</span>
      <span className="texttype-cursor" aria-hidden="true" />
    </h2>
  );
}
