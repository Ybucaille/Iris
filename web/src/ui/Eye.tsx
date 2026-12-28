import { useEffect, useRef } from 'react';

const FIBRES = Array.from({ length: 120 }, (_, index) => {
  const angle = (index / 120) * Math.PI * 2;
  const wobble = Math.abs(Math.sin(index * 12.9898) * 43758.5453) % 1; // Irregular, but the same on every visit.
  const inner = 60 + wobble * 70;
  const outer = 330 + wobble * 420;
  return {
    x1: Math.cos(angle) * inner,
    y1: Math.sin(angle) * inner,
    x2: Math.cos(angle) * outer,
    y2: Math.sin(angle) * outer,
    width: 1.5 + wobble * 3.5,
  };
});

/** A cat's eye that follows the pointer. `openness` goes from 0 (slit) to 1 (wide open). */
export function Eye({ openness }: { openness: number }) {
  const pupil = useRef<SVGGElement>(null);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const follow = (event: PointerEvent) => {
      const eye = pupil.current?.ownerSVGElement?.getBoundingClientRect();
      if (!eye) return;
      const x = (event.clientX - eye.x - eye.width / 2) / innerWidth;
      const y = (event.clientY - eye.y - eye.height / 2) / innerHeight;
      pupil.current!.style.transform = `translate(${x * 70}px, ${y * 45}px)`;
    };
    addEventListener('pointermove', follow);
    return () => removeEventListener('pointermove', follow);
  }, []);

  return (
    <svg className="eye" viewBox="-400 -260 800 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {FIBRES.map(({ width, ...line }, index) => (
        <line key={index} {...line} strokeWidth={width} />
      ))}
      <g ref={pupil} className="pupil">
        <path
          d="M0-205C95-110 95 110 0 205C-95 110-95-110 0-205Z"
          style={{ transform: `scaleX(${0.28 + openness * 1.1})` }}
        />
      </g>
    </svg>
  );
}
