import { useEffect, useState } from 'react';

const read = () => ({ width: innerWidth, height: innerHeight });

export function useScreenSize() {
  const [size, setSize] = useState(read);
  useEffect(() => {
    const update = () => setSize(read());
    addEventListener('resize', update);
    return () => removeEventListener('resize', update);
  }, []);
  return size;
}
