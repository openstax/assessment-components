import 'jest-styled-components';
import { ExercisePreview, ExercisePreviewProps } from './ExercisePreview';
import renderer from 'react-test-renderer';
import { ExerciseData, QuestionState } from '../types';
import { byClass, findAllNodes, findNode, textOf } from '../test/utils';

describe('ExercisePreview', () => {
  describe('using step data', () => {

    let exercise: ExerciseData;

    beforeEach(() => {
      exercise = {
        uid: '1@1',
        uuid: 'e4e27897-4abc-40d3-8565-5def31795edc',
        group_uuid: '20e82bf6-232e-40c8-ba68-2d22c6498f69',
        number: 1,
        version: 1,
        published_at: '2022-09-06T20:32:21.981Z',
        context: 'Context',
        stimulus_html: '<b>Stimulus HTML</b>',
        tags: [],
        authors: [{ user_id: 1, name: 'OpenStax' }],
        copyright_holders: [{ user_id: 1, name: 'OpenStax' }],
        derived_from: [],
        is_vocab: false,
        solutions_are_public: false,
        versions: [1],
        questions: [{
          id: '1234@5',
          collaborator_solutions: [
            {
              solution_type: 'no-detailed',
              content_html: `<span data-math='e^{\\text{Blue}}'></span>`,
            },
            {
              solution_type: 'detailed',
              content_html: `<span data-math='e^{\\text{Blue}}'></span>`,
            },
          ],
          formats: ['true-false'],
          stimulus_html: '',
          stem_html: '',
          is_answer_order_important: false,
          answers: [{
            id: '1',
            correctness: '1.0',
            content_html: 'True',
            feedback_html: 'Feedback',
          }, {
            id: '2',
            correctness: undefined,
            content_html: 'False',
          }],
        }],
      };
    });

    const render = (overrides: Partial<ExercisePreviewProps> = {}) =>
      renderer.create(<ExercisePreview exercise={exercise} {...overrides} />);

    const json = (overrides: Partial<ExercisePreviewProps> = {}) => render(overrides).toJSON();
    type Tree = ReturnType<typeof json>;

    const card = (tree: Tree) => findNode(tree, byClass('preview-card'));
    const marked = (tree: Tree) => ({
      question: !!findNode(tree, byClass('has-correct-answer')),
      answers: findAllNodes(tree, byClass('answers-answer')).map(byClass('answer-correct')),
    });

    it.each([true, false])('marks the card as selected only when it is: %s', (selected) => {
      const node = card(json({ selected }));

      expect(node).toBeDefined();
      expect(byClass('is-selected')(node as renderer.ReactTestRendererJSON)).toBe(selected);
    });

    it('marks the correct answer unless told not to', () => {
      expect(marked(json())).toEqual({ question: true, answers: [true, false] });
      expect(marked(json({ showCorrectAnswer: false }))).toEqual({ question: false, answers: [false, false] });
    });

    it('shows each answer\'s feedback, tied to its radio, when asked', () => {
      const tree = json({ showAllFeedback: true });
      const feedback = findNode(tree, byClass('question-feedback'));
      const [first, second] = findAllNodes(tree, node => node.type === 'input');

      expect(textOf(feedback ?? null)).toContain('Feedback');
      expect(first.props['aria-details']).toBe(feedback?.props.id);
      expect(second.props['aria-details']).toBeUndefined();
    });

    it('shows no feedback or solution unless asked', () => {
      const tree = json();

      expect(findNode(tree, byClass('question-feedback'))).toBeUndefined();
      expect(findNode(tree, byClass('detailed-solution'))).toBeUndefined();
    });

    it('keeps the detailed solution out of sight, even with all feedback shown', () => {
      const tree = json({ showAllFeedback: true });
      const footer = findNode(tree, byClass('step-card-footer')) ?? null;
      const solutions = (node: Tree) => findAllNodes(node, byClass('detailed-solution'));

      expect(solutions(tree)).toEqual(solutions(footer));
      expect(card(tree)).toHaveStyleRule('display', 'none', { modifier: '.step-card-footer' });
    });

    it('cannot be answered', () => {
      const tree = json();

      expect(findAllNodes(tree, node => node.type === 'input').map(input => input.props.disabled))
        .toEqual([true, true]);
      expect(findAllNodes(tree, node => node.type === 'button')).toHaveLength(0);
    });

    it('shows the overlay it is given once the card is hovered', () => {
      const tree = render({ overlayChildren: <button>Over</button> });

      expect(textOf(tree.toJSON())).not.toContain('Over');
      renderer.act(() => {
        tree.root.find(node => node.type === 'div' && !!node.props.onMouseOver).props.onMouseOver();
      });
      expect(textOf(tree.toJSON())).toContain('Over');
    });
  });

  describe('heading level', () => {
    const cardHeadingTypes = (exercise: ExerciseData, headingLevel?: ExercisePreviewProps['headingLevel']) =>
      renderer.create(<ExercisePreview exercise={exercise} headingLevel={headingLevel} />)
        .root.findAll((node) => typeof node.type === 'string' && /\bquestion-info\b/.test(node.props.className ?? ''))
        .map((heading) => heading.type);

    const exercise = {
      uid: '1@1', uuid: 'u', group_uuid: 'g', number: 1, version: 1, published_at: '2022-09-06T20:32:21.981Z',
      context: '', stimulus_html: '', tags: [], authors: [], copyright_holders: [], derived_from: [],
      is_vocab: false, solutions_are_public: false, versions: [1], questions: [],
    } as unknown as ExerciseData;

    it('puts the card heading at h2 unless told otherwise', () => {
      expect(cardHeadingTypes(exercise)).toEqual(['h2']);
    });

    it('puts the card heading at the level a page asks for, to sit under its own headings', () => {
      expect(cardHeadingTypes(exercise, 4)).toEqual(['h4']);
    });
  });

  describe('using questionStates', () => {
    let exercise: ExerciseData;
    let questionStates: { [key: string]: QuestionState };

    beforeEach(() => {
      exercise = {
        uid: '1@1',
        uuid: 'e4e27897-4abc-40d3-8565-5def31795edc',
        group_uuid: '20e82bf6-232e-40c8-ba68-2d22c6498f69',
        number: 1,
        version: 1,
        published_at: '2022-09-06T20:32:21.981Z',
        context: 'Context',
        stimulus_html: '<b>Stimulus HTML</b>',
        tags: [],
        authors: [{ user_id: 1, name: 'OpenStax' }],
        copyright_holders: [{ user_id: 1, name: 'OpenStax' }],
        derived_from: [],
        is_vocab: false,
        solutions_are_public: false,
        versions: [1],
        questions: [{
          id: '1234@5',
          collaborator_solutions: [],
          formats: ['true-false'],
          stimulus_html: '',
          stem_html: '',
          is_answer_order_important: false,
          answers: [{
            id: '1',
            correctness: '1.0',
            content_html: 'True',
            feedback_html: 'Feedback',
          }, {
            id: '2',
            correctness: undefined,
            content_html: 'False',
          }],
        }],
      };

      questionStates = {
        '1234@5': {
          available_points: '1.0',
          is_completed: true,
          answer_id_order: ['1', '2'],
          answer_id: 1,
          free_response: '',
          feedback_html: 'Feedback for selected answer',
          correct_answer_id: '1',
          correct_answer_feedback_html: 'Feedback for correct answer',
          attempts_remaining: 0,
          attempt_number: 1,
          incorrectAnswerId: 0,
          canAnswer: false,
          needsSaved: false,
          apiIsPending: false,
          solution: {
            content_html: 'Detailed solution',
            solution_type: 'detailed',
          },
          score: { raw: 1.0, max: 1.0 }
        },
      };
    });

    const render = (overrides: Partial<ExercisePreviewProps> = {}) => renderer.create(
      <ExercisePreview
        exercise={exercise}
        questionStates={questionStates}
        showAllFeedback={true}
        showCorrectAnswer={true}
        {...overrides}
      />
    ).toJSON();

    const checkedAnswers = (tree: ReturnType<typeof render>) =>
      findAllNodes(tree, node => node.type === 'input').map(input => !!input.props.checked);

    // labelAnswers is what turns on the Correct/Incorrect indicator
    const indicators = (tree: ReturnType<typeof render>) =>
      findAllNodes(tree, node => /-state$/.test(node.props?.id ?? '')).map(textOf);

    it('does not mark the chosen answer unless asked', () => {
      expect(checkedAnswers(render({ showChosenAnswer: false }))).toEqual([false, false]);
    });

    it('marks the chosen answer', () => {
      expect(checkedAnswers(render({ showChosenAnswer: true }))).toEqual([true, false]);
    });

    it('labels answers only when asked', () => {
      expect(indicators(render({ showChosenAnswer: true }))).toEqual([]);

      expect(indicators(render({ showChosenAnswer: true, labelAnswers: true })))
        .toEqual(['Correct Answer']);
    });
  });
});
