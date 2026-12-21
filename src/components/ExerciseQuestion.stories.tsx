import { useState } from 'react';
import type { ComponentType } from 'react';
import { ExerciseQuestion } from './ExerciseQuestion';
import { ExerciseWrapper } from './ExerciseWrapper';

/** rendered inside the card it is designed for, which supplies its gutter and type */
export default {
  decorators: [(Component: ComponentType) => (
    <ExerciseWrapper questionNumber={1} numberOfQuestions={1} questionId="1@1">
      <Component />
    </ExerciseWrapper>
  )],
};

const props = {
  question: {
    id: '1',
    stem_html: 'Is this a question?',
    collaborator_solutions: [],
    formats: [],
    stimulus_html: '',
    answers: [{
      id: '1',
      correctness: undefined,
      content_html: 'True',
    }, {
      id: '2',
      correctness: undefined,
      content_html: 'False',
    }],
    is_answer_order_important: false,
  },
  task: {
    is_deleted: false,
    type: 'homework' as const
  },
  correct_answer_id: '',
  incorrectAnswerId: '',
  hideAnswers: false,
  hidePreambles: false,
  exercise_uid: '',
  displayFormats: false,
  className: '',
  questionNumber: 1,
  displaySolution: false,
  context: '',
  feedback_html: '',
  correct_answer_feedback_html: '',
  onChange: () => null,
  choicesEnabled: true,
  hasMultipleAttempts: false,
  hasUnlimitedAttempts: false,
  onAnswerChange: () => null,
  onAnswerSave: () => null,
  onNextStep: () => null,
  is_completed: false,
  multiPartGroup: null,
  answer_id: '',
  attempts_remaining: 2,
  detailedSolution: '',
  canAnswer: true,
  needsSaved: true,
  canUpdateCurrentStep: true,
  attempt_number: 0,
  apiIsPending: false,
  hasFeedback: false
};

const exampleText =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam mauris orci, mattis scelerisque' +
  'tortor non, rhoncus consequat nulla. Cras et auctor nisl, facilisis lobortis quam. ' +
  'Nullam dui ex, molestie non maximus id, vehicula nec augue. Nulla dignissim, dolor ac rutrum sagittis, ' +
  'lorem lacus gravida nunc, ac ullamcorper odio nunc eu lacus. Mauris sit amet lacinia sapien. ' +
  'Fusce mi ante, hendrerit sed rhoncus nec, aliquam vitae diam. Nullam quis ex egestas mi egestas laoreet a non ligula. ' +
  'Nunc vulputate urna vitae nibh pretium, eget tempus enim faucibus.';

export const Default = () => <ExerciseQuestion {...props} />;
export const FreeResponseEntered = () =>
  <ExerciseQuestion {...props}
    free_response="In this free response, I will..."
  />;
export const FreeResponsePreviewEntered = () =>
  <ExerciseQuestion {...props}
    free_response={exampleText}
    previewMode
  />;
export const MultipleAttemptsAllLeft = () =>
  <ExerciseQuestion {...props}
    hasMultipleAttempts={true}
    hasUnlimitedAttempts={false}
    attempts_remaining={2}
    attempt_number={0}
  />;
export const MultipleAttemptsOneLeft = () =>
  <ExerciseQuestion {...props}
    hasMultipleAttempts={true}
    hasUnlimitedAttempts={false}
    canAnswer={true}
    needsSaved={false}
    canUpdateCurrentStep={true}
    attempts_remaining={1}
    attempt_number={1}
    incorrectAnswerId='2'
  />;

export const MultipleAttemptsOneLeftAndUnlimited = () =>
  <ExerciseQuestion {...props}
    hasMultipleAttempts={true}
    hasUnlimitedAttempts={true}
    canAnswer={true}
    needsSaved={false}
    canUpdateCurrentStep={true}
    attempts_remaining={1}
    attempt_number={1}
    incorrectAnswerId='2'
  />;

export const MultipleAttemptsNoneLeftAndUnlimited = () =>
  <ExerciseQuestion {...props}
    hasMultipleAttempts={true}
    hasUnlimitedAttempts={true}
    choicesEnabled={false}
    canAnswer={false}
    needsSaved={false}
    canUpdateCurrentStep={false}
    attempts_remaining={0}
    attempt_number={2}
    incorrectAnswerId='2'
  />;

export const UnlimitedAttemptsOnly = () =>
  <ExerciseQuestion {...props}
    hasMultipleAttempts={false}
    hasUnlimitedAttempts={true}
    choicesEnabled={false}
    canAnswer={false}
    needsSaved={false}
    canUpdateCurrentStep={false}
    attempts_remaining={0}
    attempt_number={2}
    incorrectAnswerId='2'
  />;

/** Use the last attempt: the attempts status changes from "1 attempt left" to no attempts left. */
export const LastAttemptUsed = () => {
  const [attemptsRemaining, setAttemptsRemaining] = useState(1);
  return <>
    <ExerciseQuestion {...props}
      hasMultipleAttempts={true}
      hasUnlimitedAttempts={false}
      canAnswer={attemptsRemaining > 0}
      choicesEnabled={attemptsRemaining > 0}
      needsSaved={false}
      canUpdateCurrentStep={attemptsRemaining > 0}
      attempts_remaining={attemptsRemaining}
      attempt_number={2 - attemptsRemaining}
      incorrectAnswerId='2'
    />
    <button type="button" onClick={() => setAttemptsRemaining(0)}>Use last attempt</button>
  </>;
};
