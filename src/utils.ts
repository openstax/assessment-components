import { Answer, ID } from './types';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const MAX_CORRECTNESS = '1.0';

/** Ids compare equal across string and number, so '12' and 12 are the same answer. */
export const sameId = (a?: ID | null, b?: ID | null) => String(a) === String(b);

export const isAnswerCorrect = function(answer: Pick<Answer, 'id' | 'correctness' | 'isCorrect'>, correctAnswerId?: ID | null) {
  // if answer does not have an id, check the isCorrect property.
  if (!(answer.id || correctAnswerId)) {
    return answer.isCorrect;
  }
  let isCorrect = sameId(answer.id, correctAnswerId);
  if (answer.correctness != null) { isCorrect = (answer.correctness === MAX_CORRECTNESS); }

  return isCorrect;
};

export const isAnswerIncorrect = (answer: Answer, incorrectAnswerId?: ID) =>
  // Allow multiple attempts to show incorrectness without the correct_answer_id
  sameId(answer.id, incorrectAnswerId);

export const isAnswerChecked = (answer: Answer, answerId?: ID) =>
   answer.id == answerId;

// Counts the same way cutie enforces `data-max-characters`, so limits carry over to QTI
export const countCharacters = (text: string) => text.trim().length;

export const numberfyId = (id: ID) => typeof id === 'string' ? parseInt(id, 10) : id;

/** Name for a button that expands or collapses an answer; `context` says which one, such as "for question 2". */
export const showMoreLabel = (expanded: boolean, context?: string) =>
  `${expanded ? 'Show less' : 'Show more'} of the answer${context ? ` ${context}` : ''}`;

export const formatTimestamp = (timestamp: string | number) => new Date(timestamp).toLocaleString('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
