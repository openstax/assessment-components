import cn from 'classnames';
import { ReactNode } from 'react';
import { ALPHABET, isAnswerChecked, isAnswerCorrect, isAnswerIncorrect } from '../utils';
import { Answer as AnswerType, ID } from '../types';
import { Content } from './Content';
import styled from 'styled-components';
import { colors, mixins } from '../theme';

// Styled here rather than in Question so that a standalone <Answer> or <AnswersTable> — which
// both render without a Question ancestor — does not visibly print "Choice A:".
const StyledChoiceLabel = styled.span`
  ${mixins.visuallyHidden()}
`;

const StyledAnswerIndicator = styled.div<{ state: boolean }>`
  color: ${props => props.state ? colors.answer.correct : colors.answer.incorrect};
  text-transform: uppercase;
  font-size: calc(1.1em / 1.6);
  font-weight: bold;
`;

interface IndicatorState {
  hasCorrectAnswer?: boolean;
  isCorrect?: boolean;
  isIncorrect?: boolean;
  isSelected?: boolean;
}

// Annoyingly, sometimes the incorrect answer is only signaled via hasCorrectAnswer and isSelected (not isIncorrect)
const hasIndicator = ({ hasCorrectAnswer, isCorrect, isIncorrect, isSelected }: IndicatorState) =>
  !!isCorrect || !!isIncorrect || (!!isSelected && !!hasCorrectAnswer);

// Hidden from the label's name so the name does not change with state. The radio reads it as its
// description through aria-describedby, which still finds hidden elements.
const AnswerIndicator = ({ id, ...state }: IndicatorState & { id: string }) => {
  if (!hasIndicator(state)) { return null; }

  return <StyledAnswerIndicator id={id} aria-hidden="true" state={!!state.isCorrect}>
    <span>{`${state.isCorrect ? 'Correct' : 'Incorrect'} Answer`}</span>
  </StyledAnswerIndicator>;
};

export interface AnswerProps {
  answer: AnswerType;
  iter: number;
  qid: ID;
  type: 'teacher-review' | 'teacher-preview' | 'student' | 'student-mpp';
  hasCorrectAnswer?: boolean;
  onChangeAnswer?: (answer: AnswerType) => void;
  disabled: boolean;
  answerId?: ID;
  correctAnswerId?: ID | null;
  incorrectAnswerId?: ID;
  onKeyPress?: () => void;
  answered_count?: number;
  correctIncorrectIcon?: ReactNode,
  contentRenderer?: JSX.Element;
  labelAnswers?: boolean;
  feedbackId?: string;
  /** Once the correct answer is shown, keep the radio focusable (aria-disabled) instead of disabled. Default true. */
  keepFocusOnReveal?: boolean;
}

type AnswerAnswerProps = Pick<
  AnswerBodyProps,
  'answer' |
  'contentRenderer' |
  'labelAnswers' |
  'indicatorId' |
  'contentId' |
  'hasCorrectAnswer' |
  'isCorrect' |
  'isIncorrect' |
  'isSelected'
>;

// labelAnswers defaults to true, must be explicitly false to disable
const AnswerAnswer = (props: AnswerAnswerProps) => {
  const {
    answer: { content_html },
    contentRenderer,
    labelAnswers,
    indicatorId,
    contentId,
    hasCorrectAnswer,
    isCorrect,
    isIncorrect,
    isSelected,
  } = props;
  return (
    <div className="answer-answer">
      {labelAnswers !== false && indicatorId &&
        <AnswerIndicator id={indicatorId} hasCorrectAnswer={hasCorrectAnswer} isCorrect={isCorrect}
                         isIncorrect={isIncorrect} isSelected={isSelected} />}
      <div id={contentId}>
        <Content className="answer-content" component={contentRenderer} html={content_html} />
      </div>
    </div>
  )
}

interface AnswerBodyProps extends AnswerProps {
  indicatorId?: string;
  contentId?: string;
  isCorrect?: boolean;
  isSelected?: boolean;
  isIncorrect?: boolean;
  labelAnswers?: boolean;
}

const TeacherReview = (props: AnswerBodyProps) => {
  const {
    answer,
    answered_count,
    isCorrect,
    contentRenderer,
    iter,
  } = props;
  const percent = answer.selected_count && answered_count
    ? Math.round((answer.selected_count / answered_count) * 100)
    : 0;
  return (
    <div className="review-wrapper">
      <div className={cn('review-count', { 'green': isCorrect, 'red': !isCorrect })}>
        <span
          className="selected-count"
          data-percent={`${percent}`}
        >
          {answer.selected_count}
        </span>
        <span className={cn('letter', { 'green': isCorrect, 'red': !isCorrect })}>
          {ALPHABET[iter]}
        </span>
      </div>
      <AnswerAnswer
        answer={answer}
        contentRenderer={contentRenderer} />
    </div>
  );
}

const AnswerChoice = (props: AnswerBodyProps) => {
  const {
    type,
    iter,
    answer,
    disabled,
    onKeyPress,
    qid,
    contentRenderer,
    correctIncorrectIcon,
    feedbackId,
    isSelected,
    isCorrect,
    isIncorrect,
    hasCorrectAnswer,
    labelAnswers = true,
    keepFocusOnReveal = true,
  } = props;
  let onChangeAnswer: AnswerProps['onChangeAnswer'];

  const onChange = () => onChangeAnswer && onChangeAnswer(answer);
  const inputId = `${qid}-option-${iter}`;
  const indicatorId = `${inputId}-state`;
  const letterId = `${inputId}-letter`;
  const contentId = `${inputId}-content`;
  // Only a student's own question keeps a focusable radio after the reveal; the other types stay disabled.
  const revealed = type === 'student' && !!hasCorrectAnswer && keepFocusOnReveal;
  const hasState = labelAnswers !== false && hasIndicator({ hasCorrectAnswer, isCorrect, isIncorrect, isSelected });

  if (!hasCorrectAnswer
    && (type !== 'teacher-review')
    && (type !== 'teacher-preview')
    && (type !== 'student-mpp')) {
    ({ onChangeAnswer } = props);
  }

  return <>
    {type === 'teacher-preview' &&
      <div className="correct-incorrect">
        {isCorrect && correctIncorrectIcon}
      </div>}
    <input
      type="radio"
      className="answer-input-box"
      checked={isSelected}
      id={inputId}
      name={`${qid}-options`}
      onChange={onChange}
      // Arrow keys and label clicks arrive as clicks; cancelling them keeps a revealed radio's checked state.
      onClick={revealed ? (e) => e.preventDefault() : undefined}
      // Once the answer is revealed the radio is aria-disabled, not disabled, so a focused radio keeps
      // focus. The `disabled` prop is ignored then: completing a question turns choices off.
      disabled={!revealed && (disabled || !onChangeAnswer)}
      aria-disabled={revealed ? true : undefined}
      // Named from the letter and the content only: the indicator sits inside the label, and a name
      // taken from the label would include it and change with state.
      aria-labelledby={`${letterId} ${contentId}`}
      aria-describedby={hasState ? indicatorId : undefined}
      aria-details={feedbackId}
    />
    <label
      onKeyPress={onKeyPress}
      htmlFor={inputId}
      className="answer-label">
      {/*
        The visible letter bubble is drawn with a ::before on data-answer-choice, so the span has no
        text of its own. aria-label is not allowed on a generic element, so the choice is exposed as
        real (visually hidden) text instead. No "Selected" prefix: the radio already reports its
        checked state, and a name that changes with state is its own problem.
      */}
      <span
        className="answer-letter-wrapper"
        aria-hidden="true"
        data-answer-choice={ALPHABET[iter]}
        data-test-id={`answer-choice-${ALPHABET[iter]}`}
      >
      </span>
      <StyledChoiceLabel id={letterId} className="answer-choice-label">{`Choice ${ALPHABET[iter]}:`}</StyledChoiceLabel>
      <AnswerAnswer
        answer={answer}
        contentRenderer={contentRenderer}
        labelAnswers={labelAnswers}
        indicatorId={indicatorId}
        contentId={contentId}
        hasCorrectAnswer={hasCorrectAnswer}
        isCorrect={isCorrect}
        isIncorrect={isIncorrect}
        isSelected={isSelected}
        />
    </label>
  </>
}

const AnswerBody = (props: AnswerBodyProps) => {
  return props.type === 'teacher-review'
    ? <TeacherReview {...props} />
    : <AnswerChoice {...props} />
}

export const Answer = (props: AnswerProps) => {
  const {
    type,
    answer,
    disabled,
    answerId,
    correctAnswerId,
    incorrectAnswerId,
  } = props;

  const isChecked = isAnswerChecked(answer, answerId);
  const isCorrect = isAnswerCorrect(answer, correctAnswerId);
  const isIncorrect = isAnswerIncorrect(answer, incorrectAnswerId);
  // When rendering a previous response, we can determine if it was this answer.
  // If there is no incorrectAnswerId, that means only a correct answer is present, check isCorrect.
  // If an incorrectAnswerId is present (there is only ever one, if multiple attempts are enabled,
  // it is the latest one) checking isIncorrect works because incorrectAnswerId is only set for
  // a missed attempt, meaning if an attempt is missed and then successfully re-attempted,
  // incorrectAnswerId will be empty.
  const isPreviousResponse = answerId === undefined && (!incorrectAnswerId && isCorrect || isIncorrect);

  const isSelected = isChecked || isPreviousResponse;
  const classes = cn('answers-answer', {
    'disabled': disabled,
    'answer-selected': isSelected,
    'answer-correct': isCorrect && type !== 'student-mpp',
    'answer-incorrect': incorrectAnswerId && isAnswerIncorrect(answer, incorrectAnswerId),
  });

  return (
    <div className="openstax-answer">
      <div className={classes}>
        <AnswerBody
          {...props}
          isCorrect={isCorrect}
          isSelected={isSelected}
          isIncorrect={isIncorrect} />
      </div>
    </div>
  );
}
Answer.displayName = 'OSAnswer';
