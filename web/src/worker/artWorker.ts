import { drawCat } from '../art/drawCat';
import type { ArtJobs } from './artClient';
import { answerWith } from './link';

/* Draws cats away from the page, and apart from the plans, which can keep the other worker busy for seconds. */

answerWith<ArtJobs>(
  ({ input: { look, size } }) => drawCat(look, size),
  (picture) => [picture as ImageBitmap],
);
