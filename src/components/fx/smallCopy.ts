import type { SyntheticEvent } from 'react';

/** The certificates run to 4 MB each, so pages draw a small copy of them. */
export const smallCopy = (image: string) =>
  image.replace('/certs/', '/certs/small/').replace(/\.\w+$/, '.webp');

/** For `onError`: a certificate without a small copy shows the original. */
export const fullSize = (image: string) => (event: SyntheticEvent<HTMLImageElement>) => {
  const { currentTarget } = event;
  if (!currentTarget.src.endsWith(encodeURI(image))) currentTarget.src = image;
};
