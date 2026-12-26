import * as React from "https://esm.sh/react@18.3.1";

function useJson(url, onData, onDone) {
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        if (!cancelled) onData(data);
      } catch (e) {
        console.error(`❌ Failed to load ${url}:`, e);
      }
      if (!cancelled) onDone?.(true);
    })();
    return () => { cancelled = true; };
  }, []);
}

export { useJson };
