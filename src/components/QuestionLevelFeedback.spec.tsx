import 'jest-styled-components';
import renderer from 'react-test-renderer';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { Content } from './Content';
import { QuestionLevelFeedback } from './QuestionLevelFeedback';
import { colors } from '../theme';
import { findNode, textOf } from '../test/utils';

jest.mock('../hooks/useTypesetMath', () => ({
  useTypesetMath: () => jest.fn(),
}));

describe('QuestionLevelFeedback', () => {
  it('renders an empty live region when it has nothing to say', () => {
    const tree = renderer.create(<QuestionLevelFeedback />).toJSON() as renderer.ReactTestRendererJSON;

    expect(tree.props.role).toBe('status');
    expect(tree.children).toBeNull();
  });

  it('carries its own live region', () => {
    const tree = renderer.create(<QuestionLevelFeedback detailedSolution='Because.' />);
    expect(tree.root.findByProps({ role: 'status' })).toBeTruthy();
  });

  it('takes no space while it is empty, whatever a host\'s rules would give a sibling', () => {
    const tree = renderer.create(<QuestionLevelFeedback />).toJSON();

    expect(tree).toHaveStyleRule('position', 'absolute', { modifier: ':empty' });
  });

  describe('as feedback arrives', () => {
    let container: HTMLDivElement;
    const draw = (props: React.ComponentProps<typeof QuestionLevelFeedback>) =>
      act(() => { ReactDOM.render(<QuestionLevelFeedback {...props} />, container); });
    const region = () => container.querySelector('[role=status]') as HTMLElement;

    beforeEach(() => {
      container = document.createElement('div');
      document.body.appendChild(container);
    });

    afterEach(() => {
      ReactDOM.unmountComponentAtNode(container);
      container.remove();
    });

    // a live region is announced only if it was in the page, empty, before its content arrived
    it('keeps the same, already mounted, region when its feedback arrives', () => {
      draw({});
      const before = region();
      expect(before).not.toBeNull();
      expect(before.textContent).toBe('');

      draw({ score: { raw: 1, max: 2 }, gradingComments: 'Close.', detailedSolution: 'Because.' });
      expect(region()).toBe(before);
      expect(before.textContent).toContain('Score: 1/2');
      expect(before.textContent).toContain('Close.');
      expect(before.textContent).toContain('Because.');
    });

    it('announces everything that arrives together, as one message', () => {
      draw({});

      expect(region().getAttribute('aria-live')).toBe('polite');
      expect(region().getAttribute('aria-atomic')).toBe('true');
    });
  });

  it('shows the score, then the grader\'s comment, then the detailed solution', () => {
    const tree = renderer.create(
      <QuestionLevelFeedback
        score={{ raw: 9, max: 10 }}
        gradingComments='Good work overall.'
        detailedSolution='Because eleven has no divisors but itself and one.'
      />
    ).toJSON();
    const text = textOf(tree);
    const positions = [
      'Score: 9/10',
      'Feedback: Good work overall.',
      'Detailed solution:',
      'Because eleven has no divisors but itself and one.',
    ].map(part => text.indexOf(part));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('renders the grading comment as plain text, not through Content', () => {
    const tree = renderer.create(<QuestionLevelFeedback gradingComments='<b>2 < 3</b>' />);
    expect(tree.root.findAllByType(Content)).toHaveLength(0);
    expect(tree.root.findByProps({ className: 'feedback-label' }).parent?.props.children)
      .toContain('<b>2 < 3</b>');
  });

  it('shows the score in bold, in the surrounding type size', () => {
    const tree = renderer.create(<QuestionLevelFeedback score={{ raw: 9, max: 10 }} />).toJSON();
    const score = findNode(tree, node => !!node.children?.includes('Score: ')) as renderer.ReactTestRendererJSON;

    expect(score).toHaveStyleRule('font-weight', 'bold');
    expect(score).toHaveStyleRule('font-size', 'inherit');
    expect(score).toHaveStyleRule('color', colors.palette.neutralDarker);
  });

  it("keeps the line breaks in a grader's comment, after a bold label", () => {
    const tree = renderer.create(<QuestionLevelFeedback gradingComments={'Good start.\n\nNow cite a source.'} />).toJSON();
    const comment = findNode(tree, node => !!node.children?.includes('Good start.\n\nNow cite a source.')) as renderer.ReactTestRendererJSON;
    const modifier = { modifier: '.feedback-label' };

    expect(comment).toHaveStyleRule('white-space', 'pre-wrap');
    expect(comment).toHaveStyleRule('font-size', 'inherit');
    expect(comment).toHaveStyleRule('color', colors.palette.neutralDarker);
    expect(comment).toHaveStyleRule('font-weight', 'bold', modifier);
    expect(comment).toHaveStyleRule('color', colors.palette.neutralDarker, modifier);
  });

  it('renders no score until both halves of it are known', () => {
    const tree = renderer.create(<QuestionLevelFeedback score={{ raw: 9 }} />).toJSON() as renderer.ReactTestRendererJSON;
    expect(tree.children).toBeNull();
  });

  describe('the detailed solution', () => {
    const render = () => renderer.create(<QuestionLevelFeedback detailedSolution='Because.' />);

    it('is introduced by a level 3 heading', () => {
      const heading = render().root.findByType('h3');

      expect(heading.props.className).toBe('header');
      expect(heading.children).toEqual(['Detailed solution:']);
    });

    it('is the only heading', () => {
      expect(render().root.findAll(node => /^h[1-6]$/.test(String(node.type)))).toHaveLength(1);
    });

    it('draws no heading when there is no solution', () => {
      const tree = renderer.create(<QuestionLevelFeedback gradingComments='Fine.' />);

      expect(tree.root.findAll(node => node.type === 'h3')).toHaveLength(0);
    });

    it('keeps the heading on the line of the solution, in the surrounding type', () => {
      const tree = render().toJSON() as renderer.ReactTestRendererJSON;
      const modifier = '.detailed-solution .header';

      expect(findNode(tree, node => node.type === 'h3')).toBeTruthy();
      expect(tree).toHaveStyleRule('display', 'inline', { modifier });
      expect(tree).toHaveStyleRule('font', 'inherit', { modifier });
      expect(tree).toHaveStyleRule('margin', '0 0.5rem 0 0', { modifier });
    });

    // a selected card is tinted with the header colour, and the footer shows it through
    it('is readable on the selected card', () => {
      const luminance = (hex: string) => {
        const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
          .map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [lighter, darker] = [colors.card.header.background, colors.palette.neutralDark]
        .map(luminance).sort((a, b) => b - a);
      const tree = render().toJSON() as renderer.ReactTestRendererJSON;

      expect((lighter + 0.05) / (darker + 0.05)).toBeGreaterThanOrEqual(4.5);
      expect(tree).toHaveStyleRule('color', colors.palette.neutralDark, { modifier: '.detailed-solution .header' });
      expect(tree).toHaveStyleRule('color', colors.palette.neutralDark, { modifier: '.detailed-solution .solution' });
    });
  });
});
