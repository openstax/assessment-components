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

/**
 * One sentence for the question's outcome, or '' when there is nothing to announce yet.
 * A wrong submission is `incorrectAnswerId` or, once the correct answer is shown, the selected answer.
 * The same wrong choice cannot be submitted twice, so the text changes with every wrong attempt
 * and the live region announces each one.
 */
export const resultMessage = (
  answers: Array<Pick<AnswerType, 'id' | 'correctness' | 'isCorrect'>>, correctAnswerId?: ID | null, incorrectAnswerId?: ID, answerId?: ID
): string => {
  const choice = (id?: ID | null) => {
    const index = !hasId(id) ? -1 : answers.findIndex(a => sameId(a.id, id));
    return index < 0 || index >= ALPHABET.length ? undefined : `Choice ${ALPHABET[index]}`;
  };
  // Same rule as the indicator, so an explicit `correctness` overrides the id here too.
  const correctIndex = hasId(correctAnswerId) ? answers.findIndex(a => isAnswerCorrect(a, correctAnswerId)) : -1;
  const correct = correctIndex < 0 || correctIndex >= ALPHABET.length ? undefined : `Choice ${ALPHABET[correctIndex]}`;
  const wrongId = hasId(incorrectAnswerId)
    ? incorrectAnswerId
    : hasId(correctAnswerId) && hasId(answerId) && !sameId(answerId, correctAnswerId)
      ? answerId : undefined;

  if (wrongId !== undefined) {
    const incorrect = choice(wrongId);
    return [
      incorrect ? `${incorrect} is incorrect.` : 'Incorrect.',
      correct ? `The correct answer is ${correct}.` : '',
    ].filter(Boolean).join(' ');
  }
  return correct ? `${correct} is correct.` : '';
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
