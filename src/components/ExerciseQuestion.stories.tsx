import { useRef, useState } from 'react';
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

const primeQuestion = {
  ...props.question,
  stem_html: 'Which of these is a prime number?',
  answers: [
    { id: '1', correctness: undefined, content_html: '9' },
    { id: '2', correctness: undefined, content_html: '11' },
    { id: '3', correctness: undefined, content_html: '15' },
  ],
};

/**
 * Submits answers as a host does, with two attempts and a short wait for each save. Two wrong
 * answers use up the attempts, and the last submission brings the result, the answer's feedback,
 * the detailed solution and "No attempts left" together. A correct answer says nothing about
 * attempts.
 */
export const SubmitUntilAttemptsRunOut = () => {
  const initial = { answerId: '', incorrectAnswerId: '', attemptsRemaining: 2, isCompleted: false };
  const [state, setState] = useState(initial);
  const [apiIsPending, setApiIsPending] = useState(false);
  const attemptNumber = 2 - state.attemptsRemaining;
  const saveTimeout = useRef<ReturnType<typeof setTimeout>>();

  const save = () => {
    setApiIsPending(true);
    saveTimeout.current = setTimeout(() => {
      setApiIsPending(false);
      setState(current => {
        const attemptsRemaining = current.attemptsRemaining - 1;
        return current.answerId === '2'
          ? { ...current, incorrectAnswerId: '', attemptsRemaining: 0, isCompleted: true }
          : { ...current, incorrectAnswerId: current.answerId, attemptsRemaining, isCompleted: attemptsRemaining === 0 };
      });
    }, 1000);
  };

  const startOver = () => {
    clearTimeout(saveTimeout.current);
    setApiIsPending(false);
    setState(initial);
  };

  return <>
    <ExerciseQuestion {...props}
      question={primeQuestion}
      hasMultipleAttempts={true}
      hasUnlimitedAttempts={false}
      hasFeedback={true}
      answer_id={state.answerId}
      correct_answer_id={state.isCompleted ? '2' : ''}
      incorrectAnswerId={state.incorrectAnswerId}
      feedback_html={state.incorrectAnswerId ? 'It has a divisor other than one and itself.' : ''}
      detailedSolution={state.isCompleted ? '11 has no divisors but one and itself.' : ''}
      is_completed={state.isCompleted}
      canAnswer={!state.isCompleted}
      choicesEnabled={!state.isCompleted && !apiIsPending}
      needsSaved={!state.isCompleted && state.answerId !== '' && state.answerId !== state.incorrectAnswerId}
      apiIsPending={apiIsPending}
      canUpdateCurrentStep={true}
      attempts_remaining={state.attemptsRemaining}
      attempt_number={attemptNumber}
      onAnswerChange={(answer) => setState(current => ({ ...current, answerId: String(answer.id) }))}
      onAnswerSave={save}
    />
    <button type="button" onClick={startOver}>Start over</button>
  </>;
};
