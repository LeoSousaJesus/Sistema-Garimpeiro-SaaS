import { useEffect, useState } from 'react';

export type ScraperData = {
  pain: string;
  target: string;
  company: string;
};

export function useScraperData(): ScraperData {
  const [data, setData] = useState<ScraperData>({ pain: '', target: '', company: '' });

  useEffect(() => {
    // In a real app, this might come from a context initialized on the server
    // or from a more complex routing setup. For now, we read from window.location.search
    const params = new URLSearchParams(window.location.search);
    setData({
      pain: params.get('pain') || '',
      target: params.get('target') || '',
      company: params.get('company') || '',
    });
  }, []);

  return data;
}
