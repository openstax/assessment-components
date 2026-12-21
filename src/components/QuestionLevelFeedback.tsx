import styled from 'styled-components';
import { colors } from '../theme';
import { Content } from './Content';

export const ReviewScoreText = styled.div`
  font-size: inherit;
  font-weight: bold;
  color: ${colors.palette.neutralDarker};
`;

export const FeedbackText = styled.div`
  font-size: inherit;
  color: ${colors.palette.neutralDarker};
  white-space: pre-wrap;

  .feedback-label {
    color: ${colors.palette.neutralDarker};
    font-weight: bold;
  }
`;

/**
 * The styling used to live in `Question`, nested under `&.openstax-question`, so the same
 * markup rendered in a footer got none of it. It belongs to the component now, so this
 * renders the same way wherever it is composed.
 */
const StyledQuestionLevelFeedback = styled.div`
  /* Still empty: out of the layout, so a host's sibling rules (a margin after the answers, a
     last-child rule) see no extra element. It stays in the page for a screen reader. */
  &:empty {
    position: absolute;
  }

  .detailed-solution {
    .header {
      display: inline;
      margin: 0 0.5rem 0 0;
      padding: 0;
      font: inherit;
      font-weight: bold;
      color: ${colors.palette.neutralDark};
      flex-basis: 0;
    }

    .solution {
      display: inline;
      color: ${colors.palette.neutralDark};
    }
  }
`;

export interface QuestionLevelFeedbackProps {
  score?: { raw?: number; max?: number };
  /**
   * the grader's manual-grading comment, rendered as "Feedback:". Plain text, as typed into
   * the grading textarea — it is not HTML and is not typeset.
   */
  gradingComments?: string;
  /** from the exercise definition, rendered as "Detailed solution:" */
  detailedSolution?: string;
  className?: string;
}

/**
 * Feedback about a question as a whole — its score, a grader's comment and the detailed
 * solution. Per-answer feedback (`feedback_html` on an answer) is not part of this; it
 * renders under its answer in `AnswersTable`.
 *
 * Carries its own live region, since it is the thing that appears asynchronously. A live region
 * is announced only if it is already in the page when its content arrives, so render this
 * component before there is anything to say, not once there is: it stays empty, and draws
 * nothing, until it has feedback.
 */
export const QuestionLevelFeedback = (props: QuestionLevelFeedbackProps) => {
  const { score, gradingComments, detailedSolution, className } = props;

  const scoreDisplay = typeof score?.raw === 'number' && typeof score?.max === 'number'
    ? `${score.raw}/${score.max}`
    : undefined;

  return (
    <StyledQuestionLevelFeedback className={className} role="status" aria-live="polite" aria-atomic="true">
      {scoreDisplay && <ReviewScoreText>Score: {scoreDisplay}</ReviewScoreText>}
      {gradingComments &&
        <FeedbackText>
          <span className="feedback-label">Feedback:</span>{' '}{gradingComments}
        </FeedbackText>}
      {detailedSolution &&
        <div className="detailed-solution">
          <h3 className="header">
            Detailed solution:
          </h3>
          <Content className="solution" block={true} html={detailedSolution} />
        </div>}
    </StyledQuestionLevelFeedback>
  );
};

QuestionLevelFeedback.displayName = 'OSQuestionLevelFeedback';
