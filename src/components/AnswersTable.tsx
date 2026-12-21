import { defaultAnswerType } from "../constants";
import { Answer as AnswerType, AnswerDisplayType, ID, ExerciseQuestionData } from "../types";
import { Answer } from "./Answer";
import { Feedback } from "./Feedback";
import { ALPHABET, isAnswerCorrect, sameId } from "../utils";
import styled from "styled-components";
import { mixins } from "../theme";

const ResultAnnouncement = styled.div`
  ${mixins.visuallyHidden()}
`;

// Hosts use '', 0, null or undefined for "no answer yet", so an answer id of 0 is not supported.
const hasId = (id?: ID | null): id is ID => id != null && id !== '' && id !== 0;

type ResultAnswer = Pick<AnswerType, 'id' | 'correctness' | 'isCorrect'>;

type Outcome = { result?: 'correct' | 'incorrect'; correctIndex: number; selectedIndex: number; wrongIndex: number };

const findOutcome = (
  answers: ResultAnswer[],
  correctAnswerId?: ID | null,
  incorrectAnswerId?: ID,
  answerId?: ID,
): Outcome => {
  const indexOf = (id?: ID | null) => hasId(id) ? answers.findIndex(a => sameId(a.id, id)) : -1;
  const correctIndex = hasId(correctAnswerId) ? answers.findIndex(a => isAnswerCorrect(a, correctAnswerId)) : -1;
  const selectedIndex = indexOf(answerId);
  const wrongIndex = hasId(incorrectAnswerId) ? indexOf(incorrectAnswerId) : selectedIndex;

  // Any choice the indicator marks correct counts, and it wins over an `incorrectAnswerId` left
  // over from an earlier attempt.
  if (correctIndex >= 0 && selectedIndex >= 0 && isAnswerCorrect(answers[selectedIndex], correctAnswerId)) {
    return { result: 'correct', correctIndex, selectedIndex, wrongIndex };
  }
  if (hasId(incorrectAnswerId) || (correctIndex >= 0 && selectedIndex >= 0)) {
    return { result: 'incorrect', correctIndex, selectedIndex, wrongIndex };
  }
  return { result: correctIndex >= 0 ? 'correct' : undefined, correctIndex, selectedIndex, wrongIndex };
};

/**
 * Whether the question's last submission was correct, judged as `resultMessage` judges it, or
 * undefined when there is no result yet. A correct answer may be known only from
 * `correctAnswerId`, as hosts that clear `answerId` once an answer is scored report it.
 */
export const answerOutcome = (
  answers: ResultAnswer[],
  correctAnswerId?: ID | null,
  incorrectAnswerId?: ID,
  answerId?: ID,
) => findOutcome(answers, correctAnswerId, incorrectAnswerId, answerId).result;

/**
 * One sentence for the question's outcome, or '' when there is nothing to announce yet.
 * Correct choices are found the way the indicator finds them, so an explicit `correctness`
 * overrides the id and more than one choice can be correct. A wrong submission is `incorrectAnswerId` or, once the correct answer is
 * shown, a selected answer that is not the correct one.
 * The same wrong choice cannot be submitted twice, so the text changes with every wrong attempt
 * and the live region announces each one.
 */
export const resultMessage = (
  answers: ResultAnswer[],
  correctAnswerId?: ID | null,
  incorrectAnswerId?: ID,
  answerId?: ID,
): string => {
  const { result, correctIndex, selectedIndex, wrongIndex } =
    findOutcome(answers, correctAnswerId, incorrectAnswerId, answerId);
  const label = (index: number) => index >= 0 && index < ALPHABET.length ? `Choice ${ALPHABET[index]}` : undefined;
  const saysCorrect = (index: number) => label(index) ? `${label(index)} is correct.` : 'Correct.';

  if (result === 'incorrect') {
    const incorrect = label(wrongIndex);
    const correct = label(correctIndex);
    return [
      incorrect ? `${incorrect} is incorrect.` : 'Incorrect.',
      correct ? `The correct answer is ${correct}.` : '',
    ].filter(Boolean).join(' ');
  }
  if (result === 'correct') {
    return saysCorrect(selectedIndex >= 0 ? selectedIndex : correctIndex);
  }
  return '';
};

export interface AnswersTableProps {
  question: ExerciseQuestionData;
  type?: AnswerDisplayType;
  answer_id?: ID;
  correct_answer_id?: ID | null;
  incorrectAnswerId?: ID;
  feedback_html: string;
  correct_answer_feedback_html?: string;
  answered_count?: number;
  show_all_feedback?: boolean;
  labelAnswers?: boolean;
  onChangeAnswer: (answer: AnswerType) => void;
  hideAnswers: boolean;
  hasCorrectAnswer?: boolean;
  onChangeAttempt?: () => void;
  choicesEnabled?: boolean;
  onKeyPress?: () => void;
  contentRenderer?: JSX.Element;
  instructions?: JSX.Element;
  previewMode?: boolean;
}

export const AnswersTable = (props: AnswersTableProps) => {
  let idCounter = 0;

  const {
    question, hideAnswers, type = defaultAnswerType, answered_count, choicesEnabled, correct_answer_id,
    incorrectAnswerId, answer_id, feedback_html, correct_answer_feedback_html, previewMode,
    labelAnswers, show_all_feedback = false, hasCorrectAnswer, onChangeAnswer, onKeyPress, instructions
  } = props;
  if (hideAnswers) { return null; }

  const { id } = question;

  const questionAnswerProps = {
    qid: id || `auto-${idCounter++}`,
    answerId: answer_id,
    correctAnswerId: correct_answer_id,
    incorrectAnswerId,
    hasCorrectAnswer,
    onChangeAnswer: onChangeAnswer,
    type,
    answered_count,
    disabled: previewMode || !choicesEnabled,
    labelAnswers,
    show_all_feedback,
    onKeyPress,
    keepFocusOnReveal: !previewMode,
  };

  const answersHtml = question.answers.flatMap((answer, i) => {
    const additionalProps: { answer: AnswerType, iter: number, key: string }
      = {
      answer: {
        ...answer,
        question_id: typeof question.id === 'string' ? parseInt(question.id, 10) : question.id
      },
      iter: i,
      key: `${questionAnswerProps.qid}-option-${i}`,
    };
    const answerProps = Object.assign({}, additionalProps, questionAnswerProps);
    let html: string | undefined;

    if (show_all_feedback && answer.feedback_html) {
      html = answer.feedback_html;
    } else if (sameId(answer.id, incorrectAnswerId) && feedback_html) {
      html = feedback_html;
    } else if (sameId(answer.id, correct_answer_id) && correct_answer_feedback_html) {
      html = correct_answer_feedback_html;
    }

    const feedbackId = `feedback-${questionAnswerProps.qid}-${i}`;

    return [
      <Answer feedbackId={html ? feedbackId : undefined} {...answerProps} />,
      // The live region must already be in the document (and empty) before the feedback
      // is injected into it, otherwise screen readers do not announce the feedback that
      // appears after the answer is submitted.
      <div
        key={`${feedbackId}-live-region`}
        className="question-feedback-live-region"
        aria-live="polite"
        aria-atomic="true"
      >
        {html
          ? <Feedback id={feedbackId} contentRenderer={props.contentRenderer}>{html}</Feedback>
          : null}
      </div>,
    ];
  });

  // Only a student's own question announces its result: for the other types the outcome is not
  // the viewer's, and each choice's state is still read through its radio's description.
  const announce = type === 'student' && labelAnswers !== false && !previewMode;

  return (
    <div
      {
      ...(!previewMode
        ? {
          role: "radiogroup",
          'aria-label': "Answer choices"
        }
        : {})
      }
      className="answers-table"
    >
      {/* First child, so the rules that style the last child are unaffected. */}
      {announce &&
        <ResultAnnouncement className="answers-result-live" role="status" aria-live="polite" aria-atomic="true">
          {resultMessage(question.answers, correct_answer_id, incorrectAnswerId, answer_id)}
        </ResultAnnouncement>}
      {instructions}
      {answersHtml}
    </div>
  );
}
