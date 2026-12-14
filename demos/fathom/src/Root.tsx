import React from 'react';
import {Composition} from 'remotion';
import {Film, Solo} from './Film';
import {FPS, FRAMES, H, W} from './theme';

// `Film` is the deliverable. `Act1..Act4` render the SAME timeline with only that act mounted, so an
// act-builder previews with absolute frame numbers (e.g. Act2 lives at frames 240-452) and the real beats.
export const Root: React.FC = () => (
  <>
    <Composition id="Film" component={Film} width={W} height={H} fps={FPS} durationInFrames={FRAMES} />
    {[0, 1, 2, 3].map((i) => (
      <Composition key={i} id={`Act${i + 1}`} component={() => <Solo index={i} />} width={W} height={H} fps={FPS} durationInFrames={FRAMES} />
    ))}
  </>
);
