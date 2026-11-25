import type { Tone } from './types';
import { InlineText } from '../InlineText';

export function Feedback({ text, tone }: { text: string; tone: Tone }) {
  return (
    <p className={`learn-feedback is-${tone}`} role="status">
      <InlineText text={text} />
    </p>
  );
}
