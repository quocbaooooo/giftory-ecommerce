import { Pipe, PipeTransform } from '@angular/core';

// Only untouched uploads (".../image/upload/v123/..."); URLs that already carry a transformation stay as they are.
const CLOUDINARY_ORIGINAL = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

/** Ask Cloudinary for a modern format no wider than needed. Other sources are returned unchanged. */
export function cdnImage(url: string, width: number): string;
export function cdnImage(url: string | null | undefined, width: number): string | null | undefined;
export function cdnImage(url: string | null | undefined, width: number): string | null | undefined {
  const match = url && !/\.(svg|gif)$/i.test(url) ? CLOUDINARY_ORIGINAL.exec(url) : null;
  return match ? `${match[1]}f_auto,q_auto,c_limit,w_${width}/${match[2]}` : url;
}

/** Responsive candidates, or null (no attribute) when the source cannot be resized. */
export function cdnSrcset(url: string | null | undefined, widths: number[]): string | null {
  if (!url || cdnImage(url, widths[0]) === url) return null;
  return widths.map(width => `${cdnImage(url, width)} ${width}w`).join(', ');
}

@Pipe({ name: 'cdnImage', standalone: true })
export class CdnImagePipe implements PipeTransform {
  transform(url: string | null | undefined, width: number): any { return cdnImage(url, width); }
}

@Pipe({ name: 'cdnSrcset', standalone: true })
export class CdnSrcsetPipe implements PipeTransform {
  transform(url: string | null | undefined, ...widths: number[]): string | null { return cdnSrcset(url, widths); }
}
