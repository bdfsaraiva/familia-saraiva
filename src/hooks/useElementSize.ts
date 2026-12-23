import { useEffect, useState, type RefObject } from 'react';

/** Changes whenever the element is resized, including when it first gets a size. */
export function useElementSize(ref: RefObject<Element | null>): string {
  const [size, setSize] = useState('');
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize(`${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
