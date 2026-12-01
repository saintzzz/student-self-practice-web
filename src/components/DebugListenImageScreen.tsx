import { useState } from 'react';
import ListeningImageChoiceQuestion from './ListeningImageChoiceQuestion';
import { ViewerProvider } from '../lib/viewer/ViewerContext';
import type { ListeningImageChoiceQuestion as Q } from '../types';

const QUESTION: Q = {
  id: 'debug-pic-1',
  topicId: 'debug',
  kind: 'listening-image-choice',
  word: 'cat',
  options: ['🐱', '🐶', '🐟', '🐦'],
  optionWordIds: ['cat', 'dog', 'fish', 'bird'],
  correctIndex: 0,
  explanation: 'Con mèo tiếng Anh là "cat".',
};

/** #debug-pic - visual harness for the listen->pick-image tile layout. */
export default function DebugListenImageScreen() {
  const [sel, setSel] = useState<number | null>(null);
  return (
    <ViewerProvider gradeId="grade-1" loggedIn={false}>
      <div className="min-h-screen bg-[#0E1F42] px-4 py-6">
        <div className="mx-auto max-w-lg">
          <ListeningImageChoiceQuestion
            question={QUESTION}
            selectedIndex={sel}
            onSelectOption={setSel}
          />
          <button
            type="button"
            onClick={() => setSel(null)}
            className="mt-6 rounded-lg bg-white/10 px-4 py-2 text-sm text-white"
          >
            reset
          </button>
        </div>
      </div>
    </ViewerProvider>
  );
}
