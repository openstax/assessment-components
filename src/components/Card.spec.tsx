import 'jest-styled-components';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { StepCard, StepCardProps, TaskStepCard, TaskStepCardProps } from './Card';
import renderer, { ReactTestInstance, ReactTestRendererJSON } from 'react-test-renderer';
import { colors } from '../theme';
import { findNode, textOf } from '../test/utils';

/** An element's text, as read: what is hidden from screen readers is left out. */
const readText = (node: ReactTestInstance | string): string => typeof node === 'string' ? node
  : node.props['aria-hidden'] === 'true' ? ''
  : node.children.map(readText).join('').replace(/\s+/g, ' ').trim();

/** Class, attribute and pseudo-class count of a selector: all this stylesheet's selectors need to be ranked. */
const specificityOf = (selector: string) =>
  (selector.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) || []).length;

// Lengths in px or rem as pixels, so widths in different units compare. Hosts set 1rem to 10px.
const pixels = (length?: string) => parseFloat(String(length)) * (/rem\b/.test(String(length)) ? 10 : 1);

/**
 * The value the browser would use for `property` on `element`: the declaration with the highest
 * selector specificity among the rules that match it, the later rule winning a tie. Rules inside
 * media queries count as matching, which is the worst case for a rule meant to outrank them.
 */
const effectiveValue = (element: Element, property: string) => {
  const matching: { value: string; specificity: number }[] = [];
  const visit = (rules: CSSRuleList) => Array.from(rules).forEach(rule => {
    if (rule instanceof CSSStyleRule) {
      const value = rule.style.getPropertyValue(property);
      if (!value) { return; }
      const selectors = rule.selectorText.split(',').map(selector => selector.trim()).filter(selector => element.matches(selector));
      if (selectors.length) { matching.push({ value, specificity: Math.max(...selectors.map(specificityOf)) }); }
    } else if ('cssRules' in rule) {
      visit((rule as CSSGroupingRule).cssRules);
    }
  });
  Array.from(document.styleSheets).forEach(sheet => visit(sheet.cssRules));

  return matching.reduce<{ value: string; specificity: number } | undefined>(
    (winner, next) => !winner || next.specificity >= winner.specificity ? next : winner, undefined
  )?.value;
};

describe('TaskStepCard', () => {
  let props: TaskStepCardProps;

  beforeEach(() => {
    props = {
      step: {
        uid: '1234@1',
        id: 1,
        available_points: '1.0',
      },
      questionNumber: 1,
      numberOfQuestions: 1,
    }
  });

  const render = (extra: Partial<TaskStepCardProps> = {}) => renderer.create(<TaskStepCard {...props} {...extra} />);
  const headingOf = (tree: renderer.ReactTestRenderer) =>
    tree.root.find(node => typeof node.type === 'string' && /\bquestion-info\b/.test(node.props.className ?? ''));

  it("names the question with the step's uid", () => {
    expect(readText(headingOf(render()))).toBe('Question 1|ID: 1234@1');
  });

  it('marks the card as an exercise step, keeping a class it is given', () => {
    const classes = (tree: renderer.ReactTestRenderer) => tree.root
      .findAll(node => typeof node.type === 'string' && String(node.props.className).includes('exercise-step'))
      .map(node => String(node.props.className).split(/\s+/));

    expect(classes(render())[0]).toContain('exercise-step');
    expect(classes(render({ className: 'mine' }))[0]).toEqual(expect.arrayContaining(['exercise-step', 'mine']));
  });

  it("does not show the step's available points in its header", () => {
    const tree = render({ step: { ...props.step, available_points: '2.0' } });

    expect(tree.root.findAll(node => node.props.className === 'points')).toHaveLength(0);
    expect(readText(headingOf(tree))).not.toContain('2.0');
  });

  it('renders its children in the card body', () => {
    const tree = render({ children: 'Step content' });
    const card = tree.root.find(node => typeof node.type === 'string' && node.props.className === 'step-card');
    const [, body] = card.children as ReactTestInstance[];

    expect(readText(body)).toBe('Step content');
  });
});

describe('StepCard', () => {
  let props: StepCardProps;

  beforeEach(() => {
    props = {
      availablePoints: '1.0',
      questionNumber: 1,
      numberOfQuestions: 1,
    }
  });

  const jsonOf = (element: JSX.Element) => renderer.create(element).toJSON() as ReactTestRendererJSON;
  const headingOf = (tree: renderer.ReactTestRenderer) =>
    tree.root.find(node => typeof node.type === 'string' && /\bquestion-info\b/.test(node.props.className ?? ''));

  describe('header', () => {
    it('names the question and its id', () => {
      const tree = renderer.create(<StepCard {...props} questionId="abc@1">Question content</StepCard>);

      expect(readText(headingOf(tree))).toBe('Question 1|ID: abc@1');
    });

    it('reads a range of questions as "through", for one question or several', () => {
      const several = renderer.create(<StepCard {...props} numberOfQuestions={3}>Question content</StepCard>);

      expect(readText(headingOf(several))).toBe('Questions 1 through 3|ID:');
      expect(readText(headingOf(renderer.create(<StepCard {...props}>Question content</StepCard>)))).toBe('Question 1|ID:');
    });

    it('hides the word "through" from the eye, which sees the dash instead', () => {
      const through = findNode(jsonOf(<StepCard {...props} numberOfQuestions={3}>Question content</StepCard>), node => node.type === 'span' && textOf(node) === 'through');

      expect(through).toHaveStyleRule('position', 'absolute');
      expect(through).toHaveStyleRule('clip-path', 'inset(50%)');
    });

    it('puts its available points in the header markup', () => {
      const tree = renderer.create(<StepCard {...props}>Question content</StepCard>);

      expect(readText(tree.root.findByProps({ className: 'points' }))).toBe('1.0 Points');
    });

    it('keeps what it is given for the right of the header, with or without points', () => {
      const withPoints = renderer.create(<StepCard {...props} rightHeaderChildren={<b>Badge</b>}>Question content</StepCard>);
      const withoutPoints = renderer.create(
        <StepCard {...props} availablePoints={undefined} rightHeaderChildren={<b>Badge</b>}>Question content</StepCard>
      );

      expect(readText(withPoints.root.findByProps({ className: 'points' }))).toBe('1.0 Points');
      expect(readText(withPoints.root.findByType('b'))).toBe('Badge');
      expect(withoutPoints.root.findAllByProps({ className: 'points' })).toHaveLength(0);
      expect(readText(withoutPoints.root.findByType('b'))).toBe('Badge');
    });

    it('leaves the right of the header out when there are no points and nothing to show there', () => {
      const header = jsonOf(<StepCard {...props} availablePoints={undefined}>Question content</StepCard>);
      const headerNode = findNode(header, node => String(node.props.className).includes('step-card-header')) as ReactTestRendererJSON;

      expect(headerNode.children).toHaveLength(1);
    });

    it('shows its left header content and its title content around the question number', () => {
      const tree = renderer.create(
        <StepCard {...props} leftHeaderChildren={<i>Left</i>} headerTitleChildren={<u>Title</u>}>Question content</StepCard>
      );

      expect(readText(tree.root.findByType('i'))).toBe('Left');
      expect(readText(headingOf(tree))).toBe('TitleQuestion 1|ID:');
    });
  });

  describe('frame', () => {
    it('keeps the legacy hooks existing stylesheets select on', () => {
      const outer = jsonOf(<StepCard {...props}>Question content</StepCard>);

      expect(String(outer.props.className)).toContain('step-card-outer');
      expect(outer.props['data-task-step-id']).toBe('0');
    });

    it('puts the header above the body, which holds its children', () => {
      const tree = renderer.create(<StepCard {...props}>Question content</StepCard>);
      const card = tree.root.findByProps({ className: 'step-card' });
      const [header, body] = card.children as ReactTestInstance[];

      expect(String(header.props.className)).toContain('step-card-header');
      expect(readText(body)).toBe('Question content');
    });

    it('marks the selected card', () => {
      const classOf = (selected: boolean) =>
        String((jsonOf(<StepCard {...props} selected={selected}>Question content</StepCard>).children?.[0] as ReactTestRendererJSON).props.className);

      expect(classOf(true)).toContain('is-selected');
      expect(classOf(false)).not.toContain('is-selected');
    });

    describe('in the page', () => {
      let container: HTMLDivElement;

      beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
      });

      afterEach(() => {
        act(() => { ReactDOM.unmountComponentAtNode(container); });
        container.remove();
      });

      const cardWith = (extra: Partial<StepCardProps>) => {
        act(() => { ReactDOM.render(<StepCard {...props} {...extra}>Question content</StepCard>, container); });
        return container.querySelector('.step-card-outer > div') as Element;
      };

      it('gives a selected card its own surface and rule width, even when it is compact', () => {
        const compact = cardWith({ compactDisplay: true });
        const [surface, ruleWidth, border] = ['--step-card-surface', '--step-card-rule-width', 'border'].map(property => effectiveValue(compact, property));
        act(() => { ReactDOM.unmountComponentAtNode(container); });
        const selected = cardWith({ compactDisplay: true, selected: true });

        expect(effectiveValue(selected, '--step-card-surface')).toBe(colors.card.header.background);
        expect(effectiveValue(selected, '--step-card-surface')).not.toBe(surface);
        expect(pixels(effectiveValue(selected, '--step-card-rule-width'))).toBeGreaterThan(pixels(ruleWidth));
        expect(pixels(effectiveValue(selected, 'border-width'))).toBeGreaterThan(pixels(border));
      });

      it('narrows the gutters to the compact spacing over the breakpoints', () => {
        const gutters = ['--step-card-gutter', '--step-card-gutter-top', '--step-card-gutter-bottom'];
        const regular = cardWith({});
        const regularValues = gutters.map(gutter => effectiveValue(regular, gutter));
        act(() => { ReactDOM.unmountComponentAtNode(container); });
        const compact = cardWith({ compactDisplay: true });

        regularValues.forEach(value => { expect(value).toBeDefined(); expect(value).not.toBe('var(--spacing)'); });
        gutters.forEach(gutter => expect(effectiveValue(compact, gutter)).toBe('var(--spacing)'));
      });
    });

    it('defines the gutters the sections inside it read', () => {
      const inner = jsonOf(<StepCard {...props}>Question content</StepCard>).children?.[0] as ReactTestRendererJSON;

      ['--step-card-gutter', '--step-card-gutter-top', '--step-card-gutter-bottom'].forEach(gutter => {
        expect(inner).toHaveStyleRule(gutter, expect.any(String));
      });
    });

    it('keeps its own props off the DOM element', () => {
      const inner = jsonOf(<StepCard {...props} baseFontSize="2rem" compactDisplay>Question content</StepCard>).children?.[0] as ReactTestRendererJSON;

      expect(inner.props).not.toHaveProperty('baseFontSize');
      expect(inner.props).not.toHaveProperty('compactDisplay');
    });

    it('leaves room above the card when the window scrolls to it', () => {
      const inner = jsonOf(<StepCard {...props} scrollTargetId="card">Question content</StepCard>).children?.[0] as ReactTestRendererJSON;

      expect(inner).toHaveStyleRule('scroll-margin-top', expect.any(String), { modifier: '&[id]' });
    });

    it('draws the focus ring inside the body, which the card would otherwise clip', () => {
      const card = findNode(jsonOf(<StepCard {...props} focusTargetId="section">Question content</StepCard>), node => node.props.className === 'step-card') as ReactTestRendererJSON;
      const body = (card.children as ReactTestRendererJSON[])[1];

      expect(body.props.id).toBe('section');
      expect(body).toHaveStyleRule('outline-offset', expect.stringMatching(/^-/), { modifier: ':focus-visible' });
    });

    it('sizes its text from the one base size, scaled by the text size control', () => {
      const inner = (baseFontSize?: string) => jsonOf(<StepCard {...props} baseFontSize={baseFontSize}>Question content</StepCard>).children?.[0] as ReactTestRendererJSON;

      expect(inner()).toHaveStyleRule('font-size', expect.stringMatching(/^calc\(1\.8rem \* var\(--content-text-scale,\s*1\)\)$/));
      expect(inner('2.4rem')).toHaveStyleRule('font-size', expect.stringMatching(/^calc\(2\.4rem \* var\(--content-text-scale,\s*1\)\)$/));
    });
  });

  it('makes its body a focusable group named by its header\'s question numbers when it has a focus target id', () => {
    const tree = renderer.create(
      <StepCard {...props} focusTargetId="section" questionNumber={2} numberOfQuestions={2}>Question content</StepCard>
    );
    const body = tree.root.find(node => typeof node.type === 'string' && node.props.id === 'section');

    expect(body.props.tabIndex).toBe(-1);
    expect(body.props.role).toBe('group');
    expect(body.props['aria-labelledby']).toBe('section-title');
    expect(readText(tree.root.find(node => typeof node.type === 'string' && node.props.id === 'section-title')))
      .toBe('Questions 2 through 3');
    expect(body.props.children).toBe('Question content');
  });

  it('shows its range of question numbers with a dash, read as "through"', () => {
    const tree = renderer.create(<StepCard {...props} questionNumber={2} numberOfQuestions={2}>Question content</StepCard>);
    const dash = tree.root.find(node => node.props['aria-hidden'] === 'true' && typeof node.type === 'string');

    expect(dash.props.children).toBe('-');
  });

  it('puts its scroll target id on the card, around the header', () => {
    const tree = renderer.create(
      <StepCard {...props} focusTargetId="section" scrollTargetId="card" questionNumber={2} numberOfQuestions={2}>Question content</StepCard>
    );
    const card = tree.root.find(node => typeof node.type === 'string' && node.props.id === 'card');

    expect(card.findAll(node => node.props.className === 'step-card-header' || String(node.props.className).includes('step-card-header')).length).toBeGreaterThan(0);
    expect(card.findAll(node => typeof node.type === 'string' && node.props.id === 'section')).toHaveLength(1);
  });

  it('names the group of a single question by its number', () => {
    const tree = renderer.create(
      <StepCard {...props} focusTargetId="section" questionNumber={4} numberOfQuestions={1}>Question content</StepCard>
    );

    expect(readText(tree.root.find(node => typeof node.type === 'string' && node.props.id === 'section-title')))
      .toBe('Question 4');
  });

  it('puts no id or focus target anywhere without one', () => {
    const tree = renderer.create(<StepCard {...props}>Question content</StepCard>);

    expect(tree.root.findAll(node => typeof node.type === 'string' && node.props.role === 'group')).toHaveLength(0);
  });
});

// Tests for StepCard scoring display logic
describe('StepCard heading level', () => {
  const props: StepCardProps = { availablePoints: '1.0', questionNumber: 1, numberOfQuestions: 1 };

  const headings = (headingLevel?: StepCardProps['headingLevel']) => renderer
    .create(<StepCard {...props} headingLevel={headingLevel}>Question content</StepCard>)
    .root.findAll((node) => typeof node.type === 'string' && /\bquestion-info\b/.test(node.props.className ?? ''));

  it('names the card with an h2 unless told otherwise', () => {
    expect(headings().map((heading) => heading.type)).toEqual(['h2']);
  });

  it.each([3, 4, 5, 6] as const)('names the card with an h%d when asked', (level) => {
    expect(headings(level).map((heading) => heading.type)).toEqual([`h${level}`]);
  });
});

describe('StepCard scoring display', () => {

  it('shows score and maxScore when isGraded is true (singular)', () => {
    const tree = renderer.create(
      <StepCard
        questionNumber={1}
        numberOfQuestions={1}
        showScoring={true}
        isGraded={true}
        totalScoring={{ score: 1.0, maxScore: 1.0 }}
      >
        Question content
      </StepCard>
    );
    const scoring = tree.root.findByProps({ className: 'scoring' });
    expect(scoring.findByType('span').children.join('')).toBe('1.0/1.0 point');
  });

  it('shows score and maxScore when isGraded is true (plural)', () => {
    const tree = renderer.create(
      <StepCard
        questionNumber={1}
        numberOfQuestions={1}
        showScoring={true}
        isGraded={true}
        totalScoring={{ score: 2.5, maxScore: 3.0 }}
      >
        Question content
      </StepCard>
    );
    const scoring = tree.root.findByProps({ className: 'scoring' });
    expect(scoring.findByType('span').children.join('')).toBe('2.5/3.0 points');
  });

  it('shows "ungraded" when isGraded is false', () => {
    const tree = renderer.create(
      <StepCard
        questionNumber={1}
        numberOfQuestions={1}
        showScoring={true}
        isGraded={false}
        totalScoring={{ score: 0, maxScore: 3.0 }}
      >
        Question content
      </StepCard>
    );
    const scoring = tree.root.findByProps({ className: 'scoring' });
    expect(scoring.findByType('span').children.join('')).toBe('ungraded');
  });

  it('does not render scoring when showScoring is false', () => {
    const tree = renderer.create(
      <StepCard
        questionNumber={1}
        numberOfQuestions={1}
        showScoring={false}
        isGraded={true}
        totalScoring={{ score: 1, maxScore: 2 }}
      >
        Question content
      </StepCard>
    );
    expect(() => tree.root.findByProps({ className: 'scoring' })).toThrow();
  });
});
