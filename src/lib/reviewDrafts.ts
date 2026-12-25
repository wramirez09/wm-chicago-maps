/**
 * Reviews someone has started. The API has nowhere to post them yet, so they
 * stay on this phone, and everything that shows one says so.
 */
import {useCallback, useState} from 'react';

import {settingsStorage} from '../api/storage';

export type Rating = 'yes' | 'maybe' | 'no';

export const STICKERS = [
  'Late night',
  'Good value',
  'Go solo',
  'Bring friends',
  'Loud',
  'Quiet',
  'Step-free',
  'Long wait',
] as const;
export const MAX_STICKERS = 3;
export const MAX_REVIEW_LENGTH = 280;

/** What a review is about. */
export type ReviewSubject = {key: string; title: string; subtitle: string};

export type ReviewDraft = {
  subject: ReviewSubject;
  rating: Rating;
  stickers: string[];
  text: string;
  savedAt: number;
};

const STORAGE_KEY = 'review-drafts';

function read(): ReviewDraft[] {
  try {
    const drafts = JSON.parse(settingsStorage.getString(STORAGE_KEY) ?? '[]');
    return Array.isArray(drafts) ? drafts : [];
  } catch {
    return [];
  }
}

/** The drafts on this phone, newest first; one per place or event. */
export function useReviewDrafts() {
  const [drafts, setDrafts] = useState(read);
  const replace = useCallback((next: ReviewDraft[]) => {
    settingsStorage.set(STORAGE_KEY, JSON.stringify(next));
    setDrafts(next);
  }, []);
  const remove = useCallback(
    (key: string) => replace(drafts.filter(({subject}) => subject.key !== key)),
    [drafts, replace],
  );
  const save = useCallback(
    (draft: ReviewDraft) =>
      replace([draft, ...drafts.filter(({subject}) => subject.key !== draft.subject.key)]),
    [drafts, replace],
  );
  return {drafts, save, remove};
}
