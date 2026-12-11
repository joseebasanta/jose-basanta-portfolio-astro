import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { motion } from 'motion/react';
import './card-deck-carousel.css';

type Slide = { image: string; alt: string; title: string; imageScale?: number };
type Props = { slides: Slide[] };
type Flight = { id: number; transform: string };
type Drag = {
  pointer: number;
  x: number;
  y: number;
  lastX: number;
  time: number;
  velocity: number;
  transform: string;
};

const autoplayDelay = 4200;
const wrap = (index: number, count: number) => ((index % count) + count) % count;
const pad = (number: number) => String(number).padStart(2, '0');
const tiltFor = (index: number) => {
  const fraction = (((index + 1) * 2654435761) >>> 0) / 2 ** 32;
  return (fraction * 2 - 1) * 6;
};

function CardDeckCarousel({ slides }: Props) {
  const count = slides.length;
  const [top, setTop] = useState(0);
  const [dragTransform, setDragTransform] = useState<string | null>(null);
  const [flights, setFlights] = useState(new Map<number, Flight>());
  const [instant, setInstant] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [announcement, setAnnouncement] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const topIndex = useRef(0);
  const flightSequence = useRef(0);
  const lastInteraction = useRef(-Infinity);
  const drag = useRef<Drag | null>(null);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setReduceMotion(preference.matches);
      if (preference.matches) {
        setInstant(true);
        setFlights(new Map());
        drag.current = null;
        setDragTransform(null);
      }
    };
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  const navigate = useCallback(
    (step: number, manual = true, allowMotion = true, direction = step, x = 0, y = 0) => {
      if (count < 2) return;
      if (manual) lastInteraction.current = performance.now();
      const previous = topIndex.current;
      const next = wrap(previous + step, count);
      const shouldAnimate = allowMotion && !reduceMotion;
      const width = deck.current?.offsetWidth ?? 400;
      const flight = {
        id: ++flightSequence.current,
        transform: `translate(${x + direction * width * 1.25}px, ${y * 1.4 - 40}px) rotate(${direction * 16}deg)`,
      };

      // Selection belongs to input, never to an animation's completion callback.
      topIndex.current = next;
      setTop(next);
      setInstant(!shouldAnimate);
      drag.current = null;
      setDragTransform(null);
      setFlights((current) => {
        const updated = shouldAnimate ? new Map(current) : new Map<number, Flight>();
        updated.delete(next);
        if (shouldAnimate) updated.set(previous, flight);
        return updated;
      });
      if (manual) {
        const { title, alt } = slides[next];
        setAnnouncement(`Card ${next + 1} of ${count}. ${title}. ${alt}`);
      }
    },
    [count, reduceMotion, slides],
  );

  const finishFlight = (index: number, id: number) => {
    setFlights((current) => {
      if (current.get(index)?.id !== id) return current;
      const updated = new Map(current);
      updated.delete(index);
      return updated;
    });
  };

  useEffect(() => {
    if (reduceMotion || count < 2) return;
    const timer = window.setInterval(() => {
      if (
        document.hidden ||
        drag.current ||
        root.current?.matches(':focus-within') ||
        performance.now() - lastInteraction.current < autoplayDelay
      )
        return;
      navigate(1, false);
    }, autoplayDelay);
    return () => window.clearInterval(timer);
  }, [count, reduceMotion, navigate]);

  const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') navigate(-1, true, false);
    else if (event.key === 'ArrowRight') navigate(1, true, false);
    else return;
    event.preventDefault();
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    lastInteraction.current = performance.now();
    event.currentTarget.setPointerCapture(event.pointerId);
    const transform = getComputedStyle(event.currentTarget).transform;
    drag.current = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      time: event.timeStamp,
      velocity: 0,
      transform,
    };
    if (!reduceMotion) {
      setInstant(false);
      setDragTransform(transform);
    }
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const elapsed = Math.max(1, event.timeStamp - gesture.time);
    gesture.velocity = (0.8 * (event.clientX - gesture.lastX)) / elapsed + 0.2 * gesture.velocity;
    gesture.lastX = event.clientX;
    gesture.time = event.timeStamp;
    if (reduceMotion) return;
    const x = event.clientX - gesture.x;
    const y = event.clientY - gesture.y;
    setInstant(false);
    setDragTransform(
      `translate(${x}px, ${y}px) rotate(${x * 0.05}deg) ${gesture.transform === 'none' ? '' : gesture.transform}`,
    );
  };

  const cancelDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    setDragTransform(null);
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    drag.current = null;
    lastInteraction.current = performance.now();
    const x = event.clientX - gesture.x;
    const y = event.clientY - gesture.y;
    const width = deck.current?.offsetWidth ?? 400;
    const distance = Math.abs(x);
    if (distance > width * 0.28 || (Math.abs(gesture.velocity) > 0.55 && distance > 24)) {
      navigate(1, true, true, Math.sign(x), x, y);
    } else {
      setDragTransform(null);
    }
  };

  return (
    <div
      className="card-deck"
      ref={root}
      role="region"
      aria-roledescription="carousel"
      aria-label="Visual Craft images"
      tabIndex={0}
      onKeyDown={handleKey}
    >
      <div className="card-deck-stack" ref={deck} onDragStart={(event) => event.preventDefault()}>
        {slides.map((slide, index) => {
          const depth = wrap(index - top, count);
          const layer = Math.min(depth, 3);
          const isTop = depth === 0;
          const flight = flights.get(index);
          const dragging = isTop && dragTransform !== null;
          const tilt = isTop || reduceMotion ? 0 : tiltFor(index);
          const transform = dragging
            ? dragTransform
            : flight
              ? flight.transform
              : `translateY(${-layer * 16}px) scale(${1 - layer * 0.055}) rotate(${tilt.toFixed(2)}deg)`;

          return (
            <motion.div
              key={slide.image}
              className="card-deck-print"
              data-top={isTop ? '' : undefined}
              data-motion={dragging ? 'drag' : flight ? 'fly' : undefined}
              initial={false}
              animate={{ transform, opacity: flight || depth < 4 ? 1 : 0 }}
              transition={{
                duration: instant || reduceMotion || dragging ? 0 : 0.2,
                ease: [0.23, 1, 0.32, 1],
              }}
              onAnimationComplete={() => {
                if (flight) finishFlight(index, flight.id);
              }}
              style={{
                zIndex: flight ? count + flight.id : count - depth,
                filter: flight || isTop ? undefined : `brightness(${1 - layer * 0.07})`,
              }}
              aria-hidden={!isTop}
              onPointerDown={isTop ? startDrag : undefined}
              onPointerMove={isTop ? moveDrag : undefined}
              onPointerUp={isTop ? finishDrag : undefined}
              onPointerCancel={isTop ? cancelDrag : undefined}
              onLostPointerCapture={isTop ? cancelDrag : undefined}
            >
              <img
                src={slide.image}
                alt={isTop ? slide.alt : ''}
                draggable={false}
                style={slide.imageScale ? { transform: `scale(${slide.imageScale})` } : undefined}
              />
            </motion.div>
          );
        })}
      </div>
      <div className="card-deck-controls">
        <button
          type="button"
          aria-label="Previous image"
          onClick={(event) => navigate(-1, true, event.detail !== 0)}
        >
          <i className="ph-bold ph-caret-left" aria-hidden="true" />
        </button>
        <h2>{slides[top].title}</h2>
        <span className="card-deck-count" aria-hidden="true">
          <b>{pad(top + 1)}</b> / {pad(count)}
        </span>
        <button
          type="button"
          aria-label="Next image"
          onClick={(event) => navigate(1, true, event.detail !== 0)}
        >
          <i className="ph-bold ph-caret-right" aria-hidden="true" />
        </button>
      </div>
      <span className="sr-only" role="status">
        {announcement}
      </span>
    </div>
  );
}

export function DialogCardDeckCarousel(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = host.current?.closest('dialog');
    if (!dialog) return;

    const sync = () => setOpen(dialog.open);
    const observer = new MutationObserver(sync);
    observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
    sync();
    return () => observer.disconnect();
  }, []);

  return <div ref={host}>{open && <CardDeckCarousel {...props} />}</div>;
}
