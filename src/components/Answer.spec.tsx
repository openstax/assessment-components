import { Answer, AnswerProps } from './Answer';
import renderer, { act } from 'react-test-renderer';
import { answerContent } from '../test/fixtures';
import { byClass, findNode, Rendered, textOf } from '../test/utils';

jest.mock('../hooks/useTypesetMath', () => ({
  useTypesetMath: () => jest.fn(),
}));

describe('Answer', () => {
  let props: AnswerProps;

  beforeEach(() => {
    props = {
      type: 'student',
      iter: 1,
      answer: {
        id: 1,
        question_id: 1,
        correctness: null,
        isCorrect: true,
        content_html: answerContent[0],
        selected_count: 5
      },
      onChangeAnswer: () => jest.fn(),
      disabled: false,
      onKeyPress: () => jest.fn(),
      qid: 1,
      hasCorrectAnswer: false,
      answerId: '',
      correctAnswerId: 2,
      incorrectAnswerId: 0,
      answered_count: 10,
    };
  });

  const render = (overrides: Partial<AnswerProps> = {}): Rendered =>
    renderer.create(<Answer {...props} {...overrides} />).toJSON();
  const radio = (tree: Rendered) => findNode(tree, n => n.type === 'input');
  const classesOf = (tree: Rendered) => findNode(tree, byClass('answers-answer'))?.props.className;

  it('calls onChangeAnswer with the answer when the radio changes', () => {
    const callback = jest.fn();
    const instance = renderer.create(<Answer {...props} onChangeAnswer={callback} />);
    act(() => {
      instance.root.findByType('input').props.onChange({ target: {} });
    });

    expect(callback).toHaveBeenCalledWith(props.answer);
  });

  it('renders with a custom renderer if set', () => {
    const CustomRenderer = ({ html = '' }: { html?: string }) => (
      <div className="custom-renderer" dangerouslySetInnerHTML={{ __html: html }} />
    );
    const tree = render({ contentRenderer: <CustomRenderer /> });

    expect(findNode(tree, byClass('custom-renderer'))).toBeTruthy();
  });

  it('renders a correct answer', () => {
    const tree = render({ correctAnswerId: props.answer.id, hasCorrectAnswer: true, disabled: true });

    expect(classesOf(tree)).toContain('answer-correct');
    expect(classesOf(tree)).toContain('disabled');
  });

  it('renders an incorrect answer', () => {
    const tree = render({ incorrectAnswerId: props.answer.id, hasCorrectAnswer: true });

    expect(classesOf(tree)).toContain('answer-incorrect');
    expect(classesOf(tree)).not.toContain('answer-correct');
  });

  it('renders a checked answer', () => {
    const tree = render({ answerId: props.answer.id });

    expect(radio(tree)?.props.checked).toBe(true);
    expect(classesOf(tree)).toContain('answer-selected');
  });

  it('renders an unchecked answer', () => {
    expect(radio(render())?.props.checked).toBe(false);
    expect(classesOf(render())).not.toContain('answer-selected');
  });

  it('renders teacher review as counts instead of a radio', () => {
    const tree = render({ type: 'teacher-review' });

    expect(radio(tree)).toBeUndefined();
    expect(textOf(findNode(tree, byClass('selected-count')) ?? null)).toBe('5');
    expect(findNode(tree, byClass('answer-content'))).toBeTruthy();
  });

  it('renders teacher preview with the icon on the correct answer', () => {
    const tree = render({
      type: 'teacher-preview', correctAnswerId: props.answer.id, correctIncorrectIcon: <span>Iconic</span>,
    });

    expect(textOf(findNode(tree, byClass('correct-incorrect')) ?? null)).toBe('Iconic');
    expect(radio(tree)?.props.disabled).toBe(true);
  });

  // The answer text must contribute to the radio's accessible name, so nothing with a role
  // that skips name-from-contents (such as a live region) may wrap it.
  describe('label association', () => {
    it('associates the label with the input', () => {
      const tree = render();
      const input = findNode(tree, n => n.type === 'input');
      const label = findNode(tree, n => n.type === 'label');
      expect(input?.props.id).toBe(`${props.qid}-option-${props.iter}`);
      expect(label?.props.htmlFor).toBe(input?.props.id);
      // grouped by name, which is deliberately NOT the same as the id
      expect(input?.props.name).toBe(`${props.qid}-options`);
    });

    it('renders the answer content inside the label and outside any live region', () => {
      const label = findNode(render(), n => n.type === 'label');

      expect(findNode(label ?? null, byClass('answer-content'))).toBeTruthy();

      // no role on the path from the label to the content, or the name would be truncated
      const roled = findNode(label ?? null,
        n => !!n.props?.role && !!findNode(n, byClass('answer-content')));
      expect(roled).toBeUndefined();
    });

    it('has no live region inside the label', () => {
      const tree = render({
        answerId: props.answer.id,
        correctAnswerId: props.answer.id,
        hasCorrectAnswer: true,
      });

      expect(findNode(tree, n => n.props?.role === 'status' || !!n.props?.['aria-live'])).toBeUndefined();
    });

    describe('state indicator', () => {
      const indicator = (tree: Rendered) => findNode(tree, n => n.props?.id === `${props.qid}-option-${props.iter}-state`);

      it('is visible text, hidden from the label name, and described by the radio', () => {
        const tree = render({ answerId: props.answer.id, correctAnswerId: props.answer.id, hasCorrectAnswer: true });

        expect(textOf(indicator(tree) ?? null)).toBe('Correct Answer');
        expect(indicator(tree)?.props['aria-hidden']).toBe('true');
        expect(radio(tree)?.props['aria-describedby']).toBe(indicator(tree)?.props.id);
      });

      it('reads Incorrect for a selected answer once the correct one is revealed', () => {
        const tree = render({ answerId: props.answer.id, correctAnswerId: 'other', hasCorrectAnswer: true });

        expect(textOf(indicator(tree) ?? null)).toBe('Incorrect Answer');
      });

      it('is absent, and not referenced, when there is no state', () => {
        const tree = render();

        expect(indicator(tree)).toBeUndefined();
        expect(radio(tree)?.props['aria-describedby']).toBeUndefined();
      });

      it('is absent when answers are not labelled', () => {
        const tree = render({ labelAnswers: false, correctAnswerId: props.answer.id, hasCorrectAnswer: true });

        expect(indicator(tree)).toBeUndefined();
        expect(radio(tree)?.props['aria-describedby']).toBeUndefined();
      });
    });

    describe('when the correct answer is revealed', () => {

      it('keeps the radio focusable with aria-disabled instead of disabled', () => {
        const tree = render({ answerId: props.answer.id, correctAnswerId: props.answer.id, hasCorrectAnswer: true });

        expect(radio(tree)?.props.disabled).toBe(false);
        expect(radio(tree)?.props['aria-disabled']).toBe(true);
      });

      it('cancels clicks so the checked state cannot move', () => {
        const preventDefault = jest.fn();
        radio(render({ hasCorrectAnswer: true }))?.props.onClick({ preventDefault });

        expect(preventDefault).toHaveBeenCalled();
        expect(radio(render())?.props.onClick).toBeUndefined();
      });

      it('ignores changes', () => {
        const onChangeAnswer = jest.fn();
        const tree = render({ hasCorrectAnswer: true, onChangeAnswer });

        act(() => radio(tree)?.props.onChange());
        expect(onChangeAnswer).not.toHaveBeenCalled();
      });

      it('stays focusable after the reveal even when choices are no longer enabled', () => {
        const tree = render({ hasCorrectAnswer: true, disabled: true });

        expect(radio(tree)?.props.disabled).toBe(false);
        expect(radio(tree)?.props['aria-disabled']).toBe(true);
      });

      it('is natively disabled when keepFocusOnReveal is off', () => {
        const tree = render({ hasCorrectAnswer: true, disabled: true, keepFocusOnReveal: false });

        expect(radio(tree)?.props.disabled).toBe(true);
        expect(radio(tree)?.props['aria-disabled']).toBeUndefined();
      });

      it('is natively disabled while choices are not enabled and nothing is revealed', () => {
        const tree = render({ disabled: true });

        expect(radio(tree)?.props.disabled).toBe(true);
        expect(radio(tree)?.props['aria-disabled']).toBeUndefined();
      });

      it.each(['teacher-review', 'teacher-preview', 'student-mpp'] as const)(
        'keeps %s radios natively disabled', (type) => {
          const tree = render({ type, hasCorrectAnswer: true });
          const input = findNode(tree, n => n.type === 'input');

          // teacher-review renders no radio at all
          if (input) {
            expect(input.props.disabled).toBe(true);
            expect(input.props['aria-disabled']).toBeUndefined();
          }
        });

      it('is neither disabled nor aria-disabled while the answer can change', () => {
        const tree = render();

        expect(radio(tree)?.props.disabled).toBe(false);
        expect(radio(tree)?.props['aria-disabled']).toBeUndefined();
      });
    });

    it('names the radio from the letter and the content, not the whole label', () => {
      const tree = render({ answerId: props.answer.id, correctAnswerId: props.answer.id, hasCorrectAnswer: true });
      const [letterId, contentId] = (radio(tree)?.props['aria-labelledby'] as string).split(' ');

      expect(textOf(findNode(tree, n => n.props?.id === letterId) ?? null)).toBe('Choice B:');
      expect(findNode(findNode(tree, n => n.props?.id === contentId) ?? null, byClass('answer-content'))).toBeTruthy();
      // the indicator is neither of the two named parts
      expect(findNode(findNode(tree, n => n.props?.id === contentId) ?? null, n => n.props?.['aria-hidden'] === 'true'))
        .toBeUndefined();
    });

    it('exposes the choice letter as real text rather than aria-label', () => {
      const tree = render();

      const bubble = findNode(tree, byClass('answer-letter-wrapper'));
      expect(bubble?.props['aria-label']).toBeUndefined();
      expect(bubble?.props['aria-hidden']).toBe('true');

      expect(textOf(findNode(tree, byClass('answer-choice-label')) ?? null)).toBe('Choice B:');
    });

    it('does not put the selected state in the name', () => {
      // the radio already exposes checked state; repeating it in the name duplicates the
      // announcement and makes the name change when only state changed
      const selected = render({ answerId: props.answer.id });
      expect(textOf(findNode(selected, byClass('answer-choice-label')) ?? null)).toBe('Choice B:');
    });
  });
});
