import { useEffect, useState } from 'react';
import { useAppSelector } from '../store';
import type { ThemeId } from '../store/wheelSlice';
import { backgroundFiles } from './backgroundFiles';

/**
 * The theme's picture behind everything, widened to the screen: its left piece against the left edge,
 * its right piece against the right, and between them the background colour along the cut (App.css,
 * .theme-backdrop). A theme's picture is fetched when the theme is first chosen, and fades in over the
 * last one once it is ready.
 */
export function ThemeBackdrop() {
  const theme = useAppSelector((s) => s.wheel.theme);
  // Pictures that have arrived, in the order they were first shown, and the one showing.
  const [ready, setReady] = useState<ThemeId[]>([]);
  const [shown, setShown] = useState<ThemeId | null>(null);

  useEffect(() => {
    let current = true;
    Promise.all(
      backgroundFiles(theme).map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode();
      }),
    )
      .then(() => {
        if (!current) return;
        setReady((r) => (r.includes(theme) ? r : [...r, theme]));
        setShown(theme);
      })
      // Offline or missing: the theme's colours stay as the background.
      .catch(() => current && setShown(null));
    return () => {
      current = false;
    };
  }, [theme]);

  return (
    <div className="theme-backdrops" aria-hidden="true">
      {ready.map((id) => (
        <div
          key={id}
          className={id === shown ? 'theme-backdrop shown' : 'theme-backdrop'}
          style={{
            backgroundImage: backgroundFiles(id)
              .map((src) => `url(${src})`)
              .join(', '),
          }}
        />
      ))}
    </div>
  );
}
