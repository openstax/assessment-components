import React from 'react';
import styled, { css } from 'styled-components';
import { colors, mixins } from '../theme';
import { Answer as AnswerData, ExerciseQuestionData, ID, QuestionBodyState } from '../types';
import { countCharacters, formatTimestamp, numberfyId, showMoreLabel } from '../utils';
import { CompactDisplayProps } from './compactDisplay';
import { FreeResponseGrading } from './FreeResponseGrading';
import { FreeResponseReview } from './FreeResponseReview/FreeResponseReview';
import { Question, QuestionHtml } from './Question';
import ExclamationCircle from '../assets/exclamation-circle';

/** exercises are tagged `small` today, but may switch to `short` */
export type ResponseSize = 'short' | 'small' | 'medium' | 'long';
/** `default` applies when a question has no response size, or one not listed here */
export type CharacterLimitByResponseSize = Partial<Record<ResponseSize, number>> & { default: number };
export const DEFAULT_CHARACTER_LIMIT_BY_RESPONSE_SIZE: CharacterLimitByResponseSize = {
  long: 10000, default: 4000,
};

export const StyledFreeResponse = styled.div<CompactDisplayProps>`
  ${props => props.compactDisplay && css`
    && .question-stem {
      color: ${colors.palette.neutralDarker};
      font-weight: bold;
      font-size: 1.6rem;
      line-height: 2rem;
    }
  `}
`;

const StyledQuestionStem = styled.div`
  font-size: calc(2em / 1.8);
  line-height: 1.68em;
  position: relative;
`;

const InfoRow = styled.div<{ hasChildren: boolean }>`
  margin-top: 8px;
  display: flex;
  justify-content: ${props => props.hasChildren ? 'space-between' : 'flex-end'};
  font-size: calc(1.4em / 1.8);
  /* a multiple of the font size, so the lines keep their spacing when the text is scaled */
  line-height: 1.15;

  &:not(:last-child) {
    margin-bottom: 8px;
  }

  .character-limit-error-info,
  .characters-remaining-negative {
    color: ${colors.palette.danger};
  }

  div > span + span {
    margin-left: 1rem;
  }

  .last-submitted + * {
    margin-top: 0.8rem;
  }

  color: ${colors.palette.neutralThin};
`;

const StatusAnnouncement = styled.div`
  ${mixins.visuallyHidden()}
`;

type LimitState = 'under' | 'reached' | 'over';

const NON_BREAKING_SPACE = '\u00A0';

const LIMIT_ANNOUNCEMENTS = {
  reached: 'Character limit reached',
  over: 'Character limit exceeded',
};

export const FreeResponseTextArea = styled.textarea`
  display: block;
  font-family: inherit;
  font-size: inherit;
  width: 100%;
  min-height: 10.5em;
  line-height: 1.5em;
  margin: 2.5rem 0 0 0;
  padding: 0.5em;
  border: 1px solid ${colors.palette.neutral};
  color: ${colors.palette.neutralDarker};
`;
FreeResponseTextArea.displayName = 'OSFreeResponseTextArea';

const COLLAPSED_HEIGHT = 16.8; // rem

const ReviewAnswerLabel = styled.div`
  font-size: calc(1.4em / 1.8);
  font-weight: 600;
  color: ${colors.palette.neutralThin};
  margin: 2.5rem 0 1rem 0;
`;

const ReviewAnswerText = styled.div<{ expanded: boolean; isOverflowing: boolean }>`
  border-left: 16px solid ${colors.palette.neutralLighter};
  padding-left: 1.6rem;
  margin: 1rem 0 1rem 1rem;
  max-height: ${({ expanded }) => (expanded ? 'none' : `${COLLAPSED_HEIGHT}rem`)};
  overflow: hidden;
  position: relative;
  line-height: 1.6;
  font-size: inherit;
  color: ${colors.palette.neutralDark};
  white-space: pre-wrap;
  overflow-wrap: anywhere;

  /* ends flush when nothing follows it: the frame adds the space below */
  &:last-child {
    margin-bottom: 0;
  }

  ${({ expanded, isOverflowing }) =>
    !expanded && isOverflowing
      ? css`
    display: -webkit-box;
    -webkit-line-clamp: 6;
    -webkit-box-orient: vertical;
    overflow: hidden;
    text-overflow: ellipsis;
  `
      : ''}
`;

const ReadMoreButton = styled.button.attrs({
  type: 'button'
})`
  display: inline;
  background: none;
  border: none;
  color: ${colors.palette.blue};
  padding: 0;
  margin: 0 0 0 1rem;
  cursor: pointer;
  font-size: calc(1.3em / 1.8);
  text-decoration: underline;
  white-space: nowrap;

  &:hover {
    opacity: 0.8;
  }
`;

const ResponseGradingLayout = styled.div`
  display: flex;
  /* the grading panel drops below the answer when they do not fit side by side, at a narrow width or a large text size */
  flex-wrap: wrap;
  gap: 2rem;
  align-items: flex-start;
  margin-top: 2.5rem;
`;

const ResponseColumn = styled.div`
  flex: 1 1 24rem;
  min-width: 0;
`;

const UnansweredText = styled.p`
  font-size: inherit;
  color: ${colors.palette.neutralThin};
  margin: 0;
`;

const EditableNotice = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background-color: ${colors.notice.background};
  color: ${colors.palette.neutralDarker};
  padding-left: 1rem;
  font-size: calc(1.4em / 1.8);
`;

const ValidationMessage = styled.div`
  color: ${colors.palette.danger};
  font-size: calc(1.4em / 1.8);
  font-weight: bold;
  margin-top: 0.8rem;
`;

/** Rendered against the interaction that produced them when a submission is refused. */
const VALIDATION_MESSAGES = {
  'no-answer-selected': 'Select an answer before submitting.',
  'no-response-entered': 'Enter a response before submitting.',
  'over-character-limit': 'Shorten your response to the character limit before submitting.',
};

type ValidationKey = keyof typeof VALIDATION_MESSAGES;

export interface QuestionBodyProps extends CompactDisplayProps {
  question: ExerciseQuestionData;
  /** the fields the body reads — not the whole `QuestionState` */
  state: QuestionBodyState;
  /** host state: disables the input while a save is in flight */
  apiIsPending?: boolean;
  /** host state: free response computes `dirty` from this */
  needsSaved?: boolean;
  /** when set alongside `previewMode`, the body renders the grading widget */
  onGradingSave?: (questionId: ID, data: { score: number; max: number; comment: string }) => Promise<void> | void;
  onAnswerChange: (
    answer: Omit<AnswerData, 'id'> & { id: number; question_id: number },
    status?: { canSubmit?: boolean; dirty?: boolean },
  ) => void;
  /**
   * Called on mount with a submit handle. Invoking it validates the current response,
   * renders any validation messages in the body, and returns the response — or `null`
   * when it is not valid to submit.
   */
  registerSubmit?: (submit: () => AnswerData | null) => void;
  /**
   * Called on mount with a handle that discards any unsubmitted edit, for a composer that
   * renders its own Cancel control. The body owns the baseline it reverts to.
   */
  registerCancel?: (cancel: () => void) => void;
  /**
   * Reports whether the current response can be submitted, and whether it differs from the
   * one last submitted — the two things only the body knows and a footer needs. Called on
   * mount and whenever either changes; the same values ride along on `onAnswerChange`.
   */
  onStatusChange?: (status: { canSubmit?: boolean; dirty?: boolean }) => void;
  /** how long an answer this question expects; picks the character limit from `characterLimitByResponseSize` */
  responseSize?: ResponseSize;
  /** defaults to `DEFAULT_CHARACTER_LIMIT_BY_RESPONSE_SIZE` */
  characterLimitByResponseSize?: CharacterLimitByResponseSize;
  questionNumber?: number;
  /** render as instructor-facing content: answers and solutions visible, learner controls absent */
  previewMode?: boolean;
  /** reveals every answer's `feedback_html`, not only the selected one */
  show_all_feedback?: boolean;
  /** `false` suppresses the correct/incorrect indicator; defaults to `true` */
  labelAnswers?: boolean;
  /** rendered at the bottom of the body — `QuestionLevelFeedback`, for a caller that wants it there */
  feedback?: React.ReactNode;
}

export const isFreeResponseQuestion = (question: ExerciseQuestionData) =>
  question.formats.length === 1 && question.formats.includes('free-response');

const FreeResponseBody = React.forwardRef((
  props: QuestionBodyProps, ref: React.ForwardedRef<HTMLDivElement>
) => {
  const {
    question, state, apiIsPending = false, needsSaved = false, onAnswerChange, onGradingSave,
    registerSubmit, registerCancel, responseSize, previewMode = false, feedback, compactDisplay,
    characterLimitByResponseSize = DEFAULT_CHARACTER_LIMIT_BY_RESPONSE_SIZE,
  } = props;
  const {
    is_completed, canAnswer, free_response = '', score, feedback_html, submissionTimestamp, draftTimestamp,
    submittedResponse, gradingTimestamp,
  } = state;

  const characterLimit = (responseSize && characterLimitByResponseSize[responseSize])
    ?? characterLimitByResponseSize.default;

  const [expanded, setExpanded] = React.useState(false);
  const [isOverflowing, setIsOverflowing] = React.useState(false);
  const [validation, setValidation] = React.useState<ValidationKey | null>(null);
  // The answer's content, not the capped box around it, which stops growing at its cap.
  // State rather than a ref object, so the check follows the content if its element is replaced.
  const [textNode, setTextNode] = React.useState<HTMLDivElement | null>(null);
  const [lastSettledValue, setLastSettledValue] = React.useState(free_response || '');

  const isUpdateMode = is_completed && canAnswer;
  const isPostReview = is_completed && !canAnswer;

  // Built from the question id, which is unique on the page: React 17 has no useId.
  const stemId = `free-response-stem-${question.id}`;
  const countId = `free-response-count-${question.id}`;
  const errorId = `free-response-error-${question.id}`;

  const editableNotice = !previewMode ? (
    <EditableNotice>
      <ExclamationCircle />
      You can come back and edit your response until it has been graded.
    </EditableNotice>
  ) : null;

  React.useLayoutEffect(() => {
    if (isUpdateMode && !needsSaved) {
      setLastSettledValue(free_response || '');
    }
  }, [needsSaved, isUpdateMode, free_response]);

  // Cancel reverts to the submitted answer, so the baseline is derived rather than cached:
  // when free_response holds an autosaved draft, the draft is not what cancel should restore
  const originalSubmittedValue = submittedResponse ?? lastSettledValue;

  const textHasChanged = needsSaved && (free_response || '') !== originalSubmittedValue;

  const characterCount = countCharacters(free_response || '');
  const remainingCharacters = characterLimit - characterCount;
  const isOverCharacterLimit = remainingCharacters < 0;
  const isEmpty = (free_response || '').trim().length === 0;
  const canSubmit = !isOverCharacterLimit && !isEmpty;

  // Announced when the limit is reached or passed and when a draft is saved, not on every keystroke.
  // The region is rendered empty from the first paint, which screen readers need to announce changes to it.
  const limitState: LimitState = isOverCharacterLimit ? 'over' : characterCount >= characterLimit ? 'reached' : 'under';
  const [announcement, setAnnouncement] = React.useState({ message: '', repeated: false });
  // Saves in the same minute give the same message. A trailing non-breaking space, added on every
  // other repeat, changes the region's content so a screen reader announces it again.
  const announce = (message: string) => setAnnouncement(({ message: last, repeated }) =>
    ({ message, repeated: message !== '' && message === last ? !repeated : false }));
  const previousStatus = React.useRef({ limitState, draftTimestamp });
  // A saved draft can be loaded after the page renders, which looks like a new save. Saves
  // come from the learner's typing, so one is announced only after they have typed.
  const hasTyped = React.useRef(false);
  const announcedQuestionId = React.useRef(question.id);
  React.useEffect(() => {
    if (announcedQuestionId.current !== question.id) {
      // Another question: start over, so its saved draft and limit state are not taken as changes.
      announcedQuestionId.current = question.id;
      hasTyped.current = false;
      previousStatus.current = { limitState, draftTimestamp };
      setAnnouncement({ message: '', repeated: false });
      return;
    }
    const before = previousStatus.current;
    previousStatus.current = { limitState, draftTimestamp };
    // Both can change in one update, so each is checked on its own and the messages are joined.
    const limitChanged = limitState !== before.limitState;
    const messages: string[] = [];
    if (limitChanged && limitState !== 'under') { messages.push(LIMIT_ANNOUNCEMENTS[limitState]); }
    if (hasTyped.current && draftTimestamp !== undefined && draftTimestamp !== before.draftTimestamp) {
      messages.push(`Draft last saved ${formatTimestamp(draftTimestamp)}`);
    }
    // Back under the limit with nothing else to say clears the earlier limit message.
    if (messages.length > 0 || limitChanged) { announce(messages.join('. ')); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limitState, draftTimestamp, question.id]);

  const { onStatusChange } = props;
  React.useLayoutEffect(() => {
    if (onStatusChange) { onStatusChange({ canSubmit, dirty: textHasChanged }); }
  }, [onStatusChange, canSubmit, textHasChanged]);

  const answerFor = (value: string) => ({
    id: numberfyId(question.id),
    question_id: numberfyId(question.id),
    type: 'free-response' as const,
    content_html: value,
    free_response: value,
    correctness: undefined,
  });

  React.useEffect(() => {
    if (!registerSubmit) { return; }
    registerSubmit(() => {
      if (isEmpty) { setValidation('no-response-entered'); return null; }
      if (isOverCharacterLimit) { setValidation('over-character-limit'); return null; }
      setValidation(null);
      return answerFor(free_response || '');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerSubmit, isEmpty, isOverCharacterLimit, free_response, question.id]);

  React.useEffect(() => {
    if (!registerCancel) { return; }
    registerCancel(() => onAnswerChange(answerFor(originalSubmittedValue)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerCancel, originalSubmittedValue, onAnswerChange, question.id]);

  React.useLayoutEffect(() => {
    if (!isPostReview || !textNode) { return; }

    const checkOverflow = () => {
      setIsOverflowing(!expanded && textNode.scrollHeight > COLLAPSED_HEIGHT * 10);
    };

    checkOverflow();

    // The answer's size also changes with the window width and the text size, not only its content.
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', checkOverflow);
      return () => window.removeEventListener('resize', checkOverflow);
    }
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(textNode);
    return () => observer.disconnect();
  }, [free_response, isPostReview, expanded, textNode]);

  const handleChange: React.ChangeEventHandler<HTMLTextAreaElement> = (e) => {
    // Students may type or paste past the character limit; submission is blocked instead of truncating
    const value = e.target.value;
    hasTyped.current = true;
    const valueIsEmpty = value.trim().length === 0;
    const valueIsOverLimit = countCharacters(value) > characterLimit;

    if (validation) { setValidation(null); }

    onAnswerChange(answerFor(value), {
      canSubmit: !valueIsEmpty && !valueIsOverLimit,
      dirty: needsSaved && value !== originalSubmittedValue,
    });
  };

  const stem = (
    <StyledQuestionStem id={stemId}>
      {question.stem_html &&
        <QuestionHtml type="stem" html={question.stem_html} hidden={false} />}
    </StyledQuestionStem>
  );

  const validationMessage = validation
    ? <ValidationMessage id={errorId} role="alert" className="validation-message">{VALIDATION_MESSAGES[validation]}</ValidationMessage>
    : null;

  // a preview draws no count line, so there is nothing to point at
  const describedBy = [validation ? errorId : undefined, previewMode ? undefined : countId]
    .filter(Boolean).join(' ') || undefined;

  const textarea = (
    <FreeResponseTextArea
      value={free_response || ''}
      onChange={handleChange}
      data-test-id="free-response-box"
      placeholder="Enter your response..."
      aria-labelledby={question.stem_html ? stemId : undefined}
      aria-label={question.stem_html ? undefined : 'Your response'}
      aria-describedby={describedBy}
      aria-invalid={validation ? true : undefined}
      disabled={previewMode || apiIsPending || !canAnswer}
    />
  );

  const responseStatus = draftTimestamp !== undefined
    ? `Draft last saved ${formatTimestamp(draftTimestamp)}`
    : submissionTimestamp !== undefined
      ? `Last submitted on ${formatTimestamp(submissionTimestamp)}`
      : undefined;

  const infoRow = !previewMode && (
    <InfoRow hasChildren={!!responseStatus}>
      <StatusAnnouncement role="status" aria-live="polite" aria-atomic="true">{announcement.message + (announcement.repeated ? NON_BREAKING_SPACE : '')}</StatusAnnouncement>
      {responseStatus &&<div><span className="last-submitted">{responseStatus}</span></div>}
      <div id={countId}>
        {characterCount >= characterLimit && <span className="character-limit-error-info">Character limit reached</span>}
        <span> Remaining characters: <span className={isOverCharacterLimit ? 'characters-remaining-negative' : undefined}>{remainingCharacters}</span></span>
      </div>
    </InfoRow>
  );

  const gradingWidget = (
    <FreeResponseGrading
      questionId={question.id}
      maxScore={score?.max || 1}
      score={score?.raw}
      comment={feedback_html}
      onSave={onGradingSave as NonNullable<QuestionBodyProps['onGradingSave']>}
      gradingTimestamp={gradingTimestamp}
    />
  );

  const answerId = `free-response-answer-${question.id}`;
  const answerLabelId = `free-response-answer-label-${question.id}`;
  const readMoreLabel = showMoreLabel(
    expanded, props.questionNumber === undefined ? undefined : `for question ${props.questionNumber}`
  );

  const reviewAnswer = (
    <>
      <ReviewAnswerText
        id={answerId}
        role={previewMode ? undefined : 'group'}
        aria-labelledby={previewMode ? undefined : answerLabelId}
        expanded={expanded}
        isOverflowing={isOverflowing}
      >
        <div ref={setTextNode}>{free_response || ''}</div>
      </ReviewAnswerText>
      {(isOverflowing || expanded) && (
        <ReadMoreButton
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-controls={answerId}
          aria-label={readMoreLabel}
        >
          {expanded ? 'show less' : 'show more'}
        </ReadMoreButton>
      )}
    </>
  );

  // Post-review state (read-only)
  if (isPostReview) {
    return (
      <StyledFreeResponse ref={ref} data-test-id="student-free-response" compactDisplay={compactDisplay}>
        {stem}
        {!previewMode && <ReviewAnswerLabel id={answerLabelId}>Your answer</ReviewAnswerLabel>}
        {previewMode && onGradingSave ? (
          <ResponseGradingLayout>
            <ResponseColumn>
              {reviewAnswer}
              {feedback}
            </ResponseColumn>
            {gradingWidget}
          </ResponseGradingLayout>
        ) : (
          <>
            {reviewAnswer}
            {feedback}
          </>
        )}
      </StyledFreeResponse>
    );
  }

  // Update mode (submitted, still editable)
  if (isUpdateMode) {
    return (
      <StyledFreeResponse ref={ref} data-test-id="student-free-response" compactDisplay={compactDisplay}>
        {editableNotice}
        {stem}
        {textarea}
        {validationMessage}
        {infoRow}
        {feedback}
      </StyledFreeResponse>
    );
  }

  // Initial state, not submitted yet
  return (
    <StyledFreeResponse ref={ref} data-test-id="student-free-response" compactDisplay={compactDisplay}>
      {editableNotice}
      {stem}
      {previewMode ? (
        onGradingSave ? (
          <ResponseGradingLayout>
            <ResponseColumn>
              <UnansweredText>Unanswered</UnansweredText>
            </ResponseColumn>
            {gradingWidget}
          </ResponseGradingLayout>
        ) : (
          <UnansweredText>Unanswered</UnansweredText>
        )
      ) : textarea}
      {validationMessage}
      {infoRow}
      {feedback}
    </StyledFreeResponse>
  );
});
FreeResponseBody.displayName = 'OSFreeResponseBody';

const MultipleChoiceBody = React.forwardRef((
  props: QuestionBodyProps, ref: React.ForwardedRef<HTMLDivElement>
) => {
  const {
    question, state, onAnswerChange, registerSubmit, questionNumber = 1, previewMode,
    show_all_feedback, labelAnswers, feedback, compactDisplay,
  } = props;
  const {
    answer_id, correct_answer_id, incorrectAnswerId, feedback_html, correct_answer_feedback_html,
    is_completed, canAnswer, free_response,
  } = state;

  const [validation, setValidation] = React.useState<ValidationKey | null>(null);

  const { onStatusChange } = props;
  const canSubmit = !!answer_id;
  React.useLayoutEffect(() => {
    // multiple choice has never had a `dirty`: its body is fully controlled
    if (onStatusChange) { onStatusChange({ canSubmit }); }
  }, [onStatusChange, canSubmit]);

  React.useEffect(() => {
    if (!registerSubmit) { return; }
    registerSubmit(() => {
      const selected = question.answers.find((a) => a.id === answer_id);
      if (!selected) { setValidation('no-answer-selected'); return null; }
      setValidation(null);
      return {
        ...selected,
        question_id: numberfyId(question.id),
      };
    });
  }, [registerSubmit, answer_id, question]);

  const handleChange = (answer: AnswerData) => {
    if (validation) { setValidation(null); }
    onAnswerChange(
      { ...answer, id: numberfyId(answer.id), question_id: numberfyId(question.id) },
      { canSubmit: true },
    );
  };

  return (
    <Question
      ref={ref}
      question={question}
      choicesEnabled={canAnswer}
      answer_id={answer_id}
      questionNumber={questionNumber}
      onChange={handleChange}
      feedback_html={feedback_html || ''}
      correct_answer_feedback_html={correct_answer_feedback_html}
      correct_answer_id={is_completed ? (correct_answer_id ?? null) : null}
      incorrectAnswerId={incorrectAnswerId as ID}
      hideAnswers={false}
      displayFormats={false}
      displaySolution={false}
      labelAnswers={labelAnswers}
      show_all_feedback={show_all_feedback}
      previewMode={previewMode}
      compactDisplay={compactDisplay}
      feedback={
        <>
          {validation &&
            <ValidationMessage role="alert" className="validation-message">
              {VALIDATION_MESSAGES[validation]}
            </ValidationMessage>}
          {feedback}
        </>
      }
    >
      <FreeResponseReview
        id={`free-response-review-${question.id}`}
        free_response={free_response}
        previewMode={previewMode}
        questionNumber={questionNumber}
      />
    </Question>
  );
});
MultipleChoiceBody.displayName = 'OSMultipleChoiceBody';

/**
 * The content of a question: its stem, its answers or its response input, and whatever
 * feedback a caller composes into it. Knows which format it is looking at, so the `formats`
 * dispatch lives here exactly once.
 */
export const QuestionBody = React.forwardRef((
  props: QuestionBodyProps, ref: React.ForwardedRef<HTMLDivElement>
) => isFreeResponseQuestion(props.question)
  ? <FreeResponseBody {...props} ref={ref} />
  : <MultipleChoiceBody {...props} ref={ref} />
);

QuestionBody.displayName = 'OSQuestionBody';
