import { useEffect, useState } from 'react';
import type { Sample } from '../engine/types';

export function Thumbnail({ sample }: { sample: Sample }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const created = URL.createObjectURL(sample.thumbnail);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [sample.thumbnail]);
  return url ? <img src={url} alt="" /> : null;
}
