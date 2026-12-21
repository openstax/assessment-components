import { AnswersTable, AnswersTableProps, answerOutcome, resultMessage } from './AnswersTable';
import renderer, { ReactTestRenderer } from 'react-test-renderer';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { answerContent } from '../test/fixtures';
import { Answer } from './Answer';
import { Feedback } from './Feedback';
import { byClass, findAllNodes, findNode, isJson, textOf } from '../test/utils';

jest.mock('../hooks/useTypesetMath', () => ({
  useTypesetMath: () => jest.fn(),
}));

describe('AnswersTable', () => {
  let props: AnswersTableProps;

  beforeEach(() => {
    props = {
      question: {
        id: 1,
        stem_html: '',
        collaborator_solutions: [],
        formats: [],
        stimulus_html: '',
        is_answer_order_important: false,
        answers: [{
          id: '1',
          correctness: undefined,
          content_html: 'True'
        }, {
          id: '2',
          correctness: undefined,
          content_html: 'False'
        }],
      },
      type: 'student',
      answer_id: '',
      correct_answer_id: '',
      feedback_html: '',
      correct_answer_feedback_html: '',
      answered_count: 0,
      show_all_feedback: false,
      onChangeAnswer: jest.fn(),
      hideAnswers: false,
      hasCorrectAnswer: false,
      onChangeAttempt: jest.fn(),
      choicesEnabled: false,
    };
  });

  // The feedback that belongs to each answer, read out of that answer's live region.
  const feedbackByRegion = (tree: ReactTestRenderer) => tree.root
    .findAllByProps({ className: 'question-feedback-live-region' })
    .map((region) => region.findAllByType(Feedback).map((f) => f.props.children));

  const answersWithFeedback = [{
    id: '1',
    correctness: undefined,
    content_html: 'True',
    feedback_html: 'Feedback for True',
  }, {
    id: '2',
    correctness: undefined,
    content_html: 'False',
    feedback_html: 'Feedback for False',
  }];

  // One deliberate whole-tree snapshot as a broad regression net; the rest assert the specific
  // thing they are named for, so they do not churn when Answer's markup changes.
  it('matches tutor teacher-preview snapshot', () => {
    props.question.answers.forEach((answer, i) => answer.content_html = answerContent[i]);
    const tree = renderer.create(
      <AnswersTable {...props} type="teacher-preview" onKeyPress={() => null} />
    ).toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('routes answer-level feedback to the live region of its own answer', () => {
    const tree = renderer.create(
      <AnswersTable {...props}
        show_all_feedback={true}
        question={{...props.question, answers: answersWithFeedback}}
      />
    );

    expect(feedbackByRegion(tree)).toEqual([['Feedback for True'], ['Feedback for False']]);
  });

  it('renders an empty live region per answer before there is any feedback', () => {
    const tree = renderer.create(
      <AnswersTable {...props} />
    );
    const regions = tree.root.findAllByProps({ className: 'question-feedback-live-region' });

    expect(regions.length).toBe(2);
    regions.forEach((region) => {
      expect(region.props['aria-live']).toBe('polite');
      expect(region.props['aria-atomic']).toBe('true');
      expect(region.props.children).toBeNull();
    });
    expect(tree.root.findAllByType(Feedback).length).toBe(0);
  });

  it('renders feedback into the live region of its own answer', () => {
    // Mount without feedback first: the fix depends on the empty region already being in
    // the tree when the answer is submitted, so the feedback has to arrive by updating an
    // existing region rather than by mounting a region that comes with its content.
    const tree = renderer.create(
      <AnswersTable {...props} />
    );
    const findRegions = () => tree.root.findAllByProps({ className: 'question-feedback-live-region' });

    expect(findRegions().length).toBe(2);
    expect(tree.root.findAllByType(Feedback).length).toBe(0);

    renderer.act(() => {
      tree.update(
        <AnswersTable {...props}
          answer_id="1"
          correct_answer_id="1"
          correct_answer_feedback_html="Feedback"
          hasCorrectAnswer={true}
        />
      );
    });

    const regions = findRegions();
    expect(regions.length).toBe(2);
    expect(regions[0].findAllByType(Feedback).map((f) => f.props.id)).toEqual(['feedback-1-0']);
    expect(regions[0].findByType(Feedback).props.children).toBe('Feedback');
    expect(regions[1].findAllByType(Feedback).length).toBe(0);
    expect(tree.root.findAllByType(Answer).map((a) => a.props.feedbackId))
      .toEqual(['feedback-1-0', undefined]);
  });

  it('renders incorrect answer feedback into the live region on submit', () => {
    // The incorrect branch picks its html from feedback_html/incorrectAnswerId rather than
    // correct_answer_feedback_html, so it reaches the region by a different path and needs
    // its own transition case.
    const tree = renderer.create(
      <AnswersTable {...props} />
    );
    const findRegions = () => tree.root.findAllByProps({ className: 'question-feedback-live-region' });

    expect(findRegions().length).toBe(2);
    expect(tree.root.findAllByType(Feedback).length).toBe(0);

    renderer.act(() => {
      tree.update(
        <AnswersTable {...props}
          answer_id="1"
          correct_answer_id="2"
          incorrectAnswerId="1"
          feedback_html="Feedback"
        />
      );
    });

    const regions = findRegions();
    expect(regions.length).toBe(2);
    expect(regions[0].findAllByType(Feedback).map((f) => f.props.id)).toEqual(['feedback-1-0']);
    expect(regions[0].findByType(Feedback).props.children).toBe('Feedback');
    expect(regions[1].findAllByType(Feedback).length).toBe(0);
  });

  it('keeps the same live region element when the feedback arrives', () => {
    // Rendered into a real container so the element identity can be checked: if React
    // unmounts and remounts the region along with its content there is nothing for a
    // screen reader to observe changing, and the feedback goes unannounced again.
    const container = document.createElement('div');
    document.body.appendChild(container);

    act(() => { ReactDOM.render(<AnswersTable {...props} />, container); });

    const before = container.querySelectorAll('.question-feedback-live-region');
    expect(before.length).toBe(2);
    expect(before[0].textContent).toBe('');

    act(() => {
      ReactDOM.render(
        <AnswersTable {...props}
          answer_id="1"
          correct_answer_id="1"
          correct_answer_feedback_html="Feedback"
          hasCorrectAnswer={true}
        />,
        container
      );
    });

    const after = container.querySelectorAll('.question-feedback-live-region');
    expect(after.length).toBe(2);
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBe(before[1]);
    expect(after[0].getAttribute('aria-live')).toBe('polite');
    expect(after[0].getAttribute('aria-atomic')).toBe('true');
    expect(after[0].textContent).toContain('Answer feedback:');
    expect(after[0].textContent).toContain('Feedback');
    expect(after[0].querySelector('#feedback-1-0')).not.toBeNull();
    expect(after[1].textContent).toBe('');

    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  const render = (overrides: Partial<AnswersTableProps> = {}) =>
    renderer.create(<AnswersTable {...props} {...overrides} />).toJSON();

  /**
   * Each feedback block is associated with its answer by `aria-details` on the radio, so assert
   * the pairing rather than the markup: which answer points at feedback, and what it says. The
   * hidden "Answer feedback:" label is excluded so only the feedback itself is compared.
   */
  const feedbackByAnswer = (tree: ReturnType<typeof render>) => {
    const feedback = new Map(findAllNodes(tree, byClass('question-feedback'))
      .map(node => [node.props.id, textOf(findNode(node, byClass('question-feedback-content')) || null)]));

    return findAllNodes(tree, node => node.type === 'input')
      .map(input => input.props['aria-details'])
      .map(id => (id === undefined ? null : feedback.get(id) ?? 'MISSING FEEDBACK'));
  };

  it('renders correct answer feedback', () => {
    expect(feedbackByAnswer(render({
      answer_id: '1', correct_answer_id: '1', correct_answer_feedback_html: 'Feedback',
      hasCorrectAnswer: true,
    }))).toEqual(['Feedback', null]);
  });

  it('renders incorrect answer feedback', () => {
    expect(feedbackByAnswer(render({
      answer_id: '1', correct_answer_id: '2', incorrectAnswerId: '1', feedback_html: 'Feedback',
    }))).toEqual(['Feedback', null]);
  });

  it('renders all feedback', () => {
    // with show_all_feedback every answer gets its own feedback, not just the chosen one
    expect(feedbackByAnswer(render({
      answer_id: '1', correct_answer_id: '2', incorrectAnswerId: '1', feedback_html: 'Feedback',
      show_all_feedback: true,
      question: {...props.question, answers: answersWithFeedback},
    }))).toEqual(['Feedback for True', 'Feedback for False']);
  });

  it('renders no feedback by default', () => {
    expect(feedbackByAnswer(render())).toEqual([null, null]);
  });

  it('follows every answer with its live region, so a live region always closes the table', () => {
    // the spacing rules in Question find the last answer and its feedback by this shape
    const table = findNode(render(), byClass('answers-table'));
    const kinds = (table?.children || []).filter(child => !(isJson(child) && byClass('answers-result-live')(child))).map(child => (
      isJson(child) && byClass('question-feedback-live-region')(child) ? 'live-region'
        : isJson(child) && byClass('openstax-answer')(child) ? 'answer' : 'other'
    ));

    expect(kinds).toEqual(['answer', 'live-region', 'answer', 'live-region']);
  });

  it('hides answers', () => {
    const tree = renderer.create(
      <AnswersTable {...props} hideAnswers={true} />
    ).toJSON();
    expect(tree).toBeNull();
  });

  it('generates an id if missing', () => {
    const tree = renderer.create(
      <AnswersTable {...props} question={{...props.question, id: ''}} />
    );
    // 2 answers * 3 times the prop is passed down (Answer -> AnswerBody -> RadioAnswer)
    expect(tree.root.findAllByProps({ qid: 'auto-0' }).length).toBe(6);
  });

  it('defaults type and show_all_feedback', () => {
    const tree = renderer.create(
      <AnswersTable {...props} type={undefined} show_all_feedback={undefined} />
    );
    const allProps = tree.root.findAllByType(Answer).map((a) => a.props);
    expect(allProps.map((props) => props['type'])).toEqual(['student', 'student']);
    expect(allProps.map((props) => props['show_all_feedback'])).toEqual([false, false]);
  });

  it('renders teacher-preview type', () => {
    const type = 'teacher-preview';
    const tree = renderer.create(
      <AnswersTable {...props} question={{...props.question, id: ''}} type={type} />
    );
    expect(tree.root.findAllByType(Answer).map((a) => a.props['type'])).toEqual([type, type]);
  });

  it('renders instructions', () => {
    const table = findNode(render({ instructions: <b>Instructions</b> }), byClass('answers-table'));

    expect(textOf(table || null)).toContain('Instructions');
    expect(textOf(findNode(render(), byClass('answers-table')) || null)).not.toContain('Instructions');
  });

  it('casts question id to a number', () => {
    props.question.id = '1';
    const tree = renderer.create(
      <AnswersTable {...props} />
    );
    expect(tree.root.findAllByType(Answer)[0].props.answer.question_id).toEqual(1);
  });

  describe('result announcement', () => {
    const choices = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const region = (overrides: Partial<AnswersTableProps> = {}) => findNode(
      renderer.create(<AnswersTable {...props} {...overrides} />).toJSON(), byClass('answers-result-live')
    );

    it('judges the outcome by the same rule as the message', () => {
      expect(answerOutcome(choices)).toBeUndefined();
      expect(answerOutcome(choices, 'c')).toBe('correct');
      expect(answerOutcome(choices, null, 'b')).toBe('incorrect');
      expect(answerOutcome(choices, 'c', 'b')).toBe('incorrect');
      expect(answerOutcome(choices, 'c', undefined, 'b')).toBe('incorrect');
      // a correct selection wins over an incorrect answer left from an earlier attempt
      expect(answerOutcome(choices, 'c', 'b', 'c')).toBe('correct');
    });

    it('builds one message from the final state', () => {
      expect(resultMessage(choices)).toBe('');
      expect(resultMessage(choices, 'c')).toBe('Choice C is correct.');
      expect(resultMessage(choices, null, 'b')).toBe('Choice B is incorrect.');
      expect(resultMessage(choices, 'c', 'b')).toBe('Choice B is incorrect. The correct answer is Choice C.');
      expect(resultMessage(choices, 'zzz', 'qqq')).toBe('Incorrect.');
    });

    it.each(['', 0, null, undefined])('announces nothing for the unset value %p', (unset) => {
      const ids = [{ id: 1 }, { id: 2 }];
      expect(resultMessage(ids, unset as never, unset as never, unset as never)).toBe('');
      // a successful submission is not reported as incorrect
      expect(resultMessage(ids, 2, unset as never)).toBe('Choice B is correct.');
    });

    it('names the selected answer as incorrect when only the correct answer is known', () => {
      expect(resultMessage(choices, 'c', undefined, 'b')).toBe('Choice B is incorrect. The correct answer is Choice C.');
      expect(resultMessage(choices, 'c', undefined, 'c')).toBe('Choice C is correct.');
    });

    it('attaches feedback by the same id comparison as the message', () => {
      const tree = renderer.create(
        <AnswersTable {...props} answer_id="1" incorrectAnswerId={1 as unknown as string}
          correct_answer_id="2" feedback_html="Not quite." hasCorrectAnswer />
      );
      expect(feedbackByRegion(tree)).toEqual([['Not quite.'], []]);
    });

    it('names the choice the indicator marks correct when explicit correctness overrides the id', () => {
      const answers = [{ id: 1, correctness: '1.0' }, { id: 2, correctness: '0.0' }, { id: 3, correctness: '0.0' }];
      expect(resultMessage(answers, 3, 2)).toBe('Choice B is incorrect. The correct answer is Choice A.');
      expect(resultMessage(answers, 3)).toBe('Choice A is correct.');
    });

    it('calls a selected answer correct when explicit correctness marks it, whatever the correct id says', () => {
      const answers = [{ id: 1, correctness: '1.0' }, { id: 2, correctness: '0.0' }, { id: 3, correctness: '0.0' }];
      expect(resultMessage(answers, 3, undefined, 1)).toBe('Choice A is correct.');
      expect(resultMessage(answers, 3, undefined, 2)).toBe('Choice B is incorrect. The correct answer is Choice A.');
    });

    it('calls any choice marked correct correct, when several are', () => {
      const answers = [{ id: 1, correctness: '1.0' }, { id: 2, correctness: '1.0' }, { id: 3, correctness: '0.0' }];
      expect(resultMessage(answers, 1, undefined, 2)).toBe('Choice B is correct.');
      expect(resultMessage(answers, 1, undefined, 3)).toBe('Choice C is incorrect. The correct answer is Choice A.');
    });

    it('does not read an undefined label for a choice past the alphabet', () => {
      const many = Array.from({ length: 27 }, (_, i) => ({ id: i + 1 }));
      expect(resultMessage(many, 27, undefined, 27)).toBe('Correct.');
      expect(resultMessage(many, 27)).toBe('Correct.');
      expect(resultMessage(many, 1, undefined, 27)).toBe('Incorrect. The correct answer is Choice A.');
    });

    it('prefers a correct selection over a leftover incorrect id', () => {
      expect(resultMessage(choices, 'c', 'b', 'c')).toBe('Choice C is correct.');
      expect(resultMessage(choices, 'c', 'b', 'b')).toBe('Choice B is incorrect. The correct answer is Choice C.');
    });

    it('does not name a correct choice before the correct answer is revealed', () => {
      expect(resultMessage([{ id: 1, correctness: '1.0' }, { id: 2 }], undefined, 2)).toBe('Choice B is incorrect.');
      expect(resultMessage([{ id: 1, correctness: '1.0' }, { id: 2 }])).toBe('');
    });

    it('matches ids across string and number', () => {
      expect(resultMessage([{ id: 1 }, { id: 2 }], '2', '1')).toBe('Choice A is incorrect. The correct answer is Choice B.');
    });

    it('renders one empty polite status region before there is a result', () => {
      const live = region();
      expect(live?.props.role).toBe('status');
      expect(live?.props['aria-live']).toBe('polite');
      expect(live?.props['aria-atomic']).toBe('true');
      expect(textOf(live ?? null)).toBe('');
    });

    it('is the only status region in the table', () => {
      const tree = renderer.create(
        <AnswersTable {...props} answer_id="1" correct_answer_id="2" incorrectAnswerId="1" hasCorrectAnswer />
      ).toJSON();
      expect(findAllNodes(tree, n => n.props?.role === 'status').length).toBe(1);
    });

    it('announces the final wrong answer with the correct choice, in one update', () => {
      const tree = renderer.create(<AnswersTable {...props} answer_id="1" incorrectAnswerId="1" />);
      const text = () => textOf(findNode(tree.toJSON(), byClass('answers-result-live')) ?? null);
      expect(text()).toBe('Choice A is incorrect.');

      renderer.act(() => {
        tree.update(
          <AnswersTable {...props} answer_id="1" incorrectAnswerId="1" correct_answer_id="2" hasCorrectAnswer />
        );
      });
      expect(text()).toBe('Choice A is incorrect. The correct answer is Choice B.');
    });

    it('announces a correct answer', () => {
      expect(textOf(region({ answer_id: '2', correct_answer_id: '2', hasCorrectAnswer: true }) ?? null))
        .toBe('Choice B is correct.');
    });

    it('names no choice beyond the alphabet', () => {
      const many = Array.from({ length: 27 }, (_, i) => ({ id: i + 1 }));
      expect(resultMessage(many, 27)).toBe('Correct.');
      expect(resultMessage(many, 27, 1)).toBe('Choice A is incorrect.');
    });

    it('is not rendered for non-student types', () => {
      ['teacher-review', 'teacher-preview', 'student-mpp'].forEach(type =>
        expect(region({ type: type as AnswersTableProps['type'] })).toBeUndefined());
    });

    it('already holds the message when mounted after the answer was revealed', () => {
      expect(textOf(region({ correct_answer_id: '2', incorrectAnswerId: '1', hasCorrectAnswer: true }) ?? null))
        .toBe('Choice A is incorrect. The correct answer is Choice B.');
    });

    it('is not rendered in preview mode or when answers are not labelled', () => {
      expect(region({ previewMode: true })).toBeUndefined();
      expect(region({ labelAnswers: false })).toBeUndefined();
    });
  });

  describe('radios after the correct answer is revealed', () => {
    const inputs = (overrides: Partial<AnswersTableProps>) => findAllNodes(
      renderer.create(<AnswersTable {...props} {...overrides} />).toJSON(), n => n.type === 'input'
    );
    const completed = { answer_id: '1', incorrectAnswerId: '1', correct_answer_id: '2', hasCorrectAnswer: true };

    it('stay focusable when completion turns choices off', () => {
      inputs({ ...completed, choicesEnabled: false }).forEach(input => {
        expect(input.props.disabled).toBe(false);
        expect(input.props['aria-disabled']).toBe(true);
      });
    });

    it('stay disabled in preview mode', () => {
      inputs({ ...completed, choicesEnabled: false, previewMode: true }).forEach(input => {
        expect(input.props.disabled).toBe(true);
        expect(input.props['aria-disabled']).toBeUndefined();
      });
    });
  });
});
