import { useEffect, useState } from "react";

// Image clips carry no pixels in the history list; each card asks the main
// process for its thumbnail when it renders. Recent thumbnails are cached so
// scrolling and refreshes do not fetch them again.
const MAX_CACHED = 300;
const thumbnails = new Map();

const remember = (id, url) => {
  thumbnails.delete(id);
  thumbnails.set(id, url);
  if (thumbnails.size > MAX_CACHED) thumbnails.delete(thumbnails.keys().next().value);
};

export const useClipThumbnail = (id, enabled) => {
  const [url, setUrl] = useState(() => (enabled ? (thumbnails.get(id) ?? null) : null));

  useEffect(() => {
    if (!enabled) return undefined;
    if (thumbnails.has(id)) {
      setUrl(thumbnails.get(id));
      return undefined;
    }
    let active = true;
    window.pasteora
      .getClipThumbnail(id)
      .then((next) => {
        if (next) remember(id, next);
        if (active) setUrl(next);
      })
      .catch(() => active && setUrl(null));
    return () => {
      active = false;
    };
  }, [id, enabled]);

  return url;
};

// The full-size image, for the details pane only.
export const useClipImage = (id, enabled) => {
  const [image, setImage] = useState(null);

  useEffect(() => {
    setImage(null);
    if (!enabled) return undefined;
    let active = true;
    window.pasteora
      .getClipImage(id)
      .then((next) => active && setImage(next))
      .catch(() => active && setImage(null));
    return () => {
      active = false;
    };
  }, [id, enabled]);

  return image;
};
