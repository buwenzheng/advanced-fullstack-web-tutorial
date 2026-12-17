import { describe, expect, it } from 'vitest';
import {
  ONE_DARK_BACKGROUND,
  ONE_DARK_READABLE_COMMENT,
  ONE_DARK_READABLE_NAME,
} from '../src/components/editor/oneDarkReadable';

function channel(hex: string, start: number): number {
  const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const normalized = hex.replace('#', '');
  return (
    0.2126 * channel(normalized, 0) +
    0.7152 * channel(normalized, 2) +
    0.0722 * channel(normalized, 4)
  );
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

describe('One Dark readable contrast', () => {
  it('keeps comment, gutter, and identifier colors at WCAG AA on the editor background', () => {
    expect(contrastRatio(ONE_DARK_READABLE_COMMENT, ONE_DARK_BACKGROUND)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrastRatio(ONE_DARK_READABLE_NAME, ONE_DARK_BACKGROUND)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#7d8799', ONE_DARK_BACKGROUND)).toBeLessThan(4.5);
    expect(contrastRatio('#e06c75', ONE_DARK_BACKGROUND)).toBeLessThan(4.5);
  });
});
