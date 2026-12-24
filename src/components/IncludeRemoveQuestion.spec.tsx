import 'jest-styled-components';
import renderer from 'react-test-renderer';
import { IncludeRemoveQuestion } from './IncludeRemoveQuestion/index';
import { colors } from '../theme';
import { byClass, contrastRatio, findAllNodes, textOf } from '../test/utils';

describe('IncludeRemoveQuestion', () => {
  describe('buttons', () => {
    const setup = (buttonVariant: 'include' | 'remove') => {
      const handlers = { onIncludeHandler: jest.fn(), onRemoveHandler: jest.fn(), onClickDetails: jest.fn() };
      const component = renderer.create(<IncludeRemoveQuestion buttonVariant={buttonVariant} {...handlers} />);
      const [action, details] = component.root.findAllByType('button');
      return { handlers, action, details, icons: component.root.findAllByType('svg'), tree: component.toJSON() };
    };

    it.each`
      buttonVariant | icon       | colour
      ${'include'}  | ${'plus'}  | ${colors.palette.mediumBlue}
      ${'remove'}   | ${'minus'} | ${colors.palette.orange}
    `('the $buttonVariant button shows a $icon icon on a $colour fill', ({ buttonVariant, icon, colour }) => {
      const { icons, tree } = setup(buttonVariant);

      const [button] = findAllNodes(tree, node => node.type === 'button');
      const [svg] = findAllNodes(tree, node => node.type === 'svg');

      expect(byClass(buttonVariant)(button)).toBe(true);
      expect(button).toHaveStyleRule('background-color', colour, { modifier: `&.${buttonVariant}` });
      expect(icons[0].props['data-icon']).toBe(icon);
      expect(byClass(buttonVariant)(svg)).toBe(true);
      expect(svg).toHaveStyleRule('color', colour, { modifier: `&.${buttonVariant}` });
    });

    it('shows an ellipsis icon on the dark grey details button in both variants', () => {
      (['include', 'remove'] as const).forEach(buttonVariant => {
        const { icons, tree } = setup(buttonVariant);
        const [, button] = findAllNodes(tree, node => node.type === 'button');
        const [, svg] = findAllNodes(tree, node => node.type === 'svg');

        expect(byClass('details')(button)).toBe(true);
        expect(icons[1].props['data-icon']).toBe('ellipsis');
        expect(byClass('details')(svg)).toBe(true);
        expect(button).toHaveStyleRule('background-color', colors.palette.neutralDarker, { modifier: '&.details' });
        expect(svg).toHaveStyleRule('color', colors.palette.neutralDarker, { modifier: '&.details' });
      });
    });

    it('draws a white ring inside each button on focus', () => {
      const { tree } = setup('include');
      const [button] = findAllNodes(tree, node => node.type === 'button');

      expect(button).toHaveStyleRule('outline', expect.stringContaining(`solid ${colors.palette.white}`), { modifier: ':focus-visible' });
      expect(button).toHaveStyleRule('outline-offset', expect.stringMatching(/^-/), { modifier: ':focus-visible' });
    });

    it.each`
      buttonVariant | called             | notCalled
      ${'include'}  | ${'onIncludeHandler'} | ${'onRemoveHandler'}
      ${'remove'}   | ${'onRemoveHandler'}  | ${'onIncludeHandler'}
    `('pressing the $buttonVariant button calls only $called', ({ buttonVariant, called, notCalled }) => {
      const { handlers, action } = setup(buttonVariant);

      renderer.act(() => action.props.onClick());

      expect(handlers[called as keyof typeof handlers]).toHaveBeenCalledTimes(1);
      expect(handlers[notCalled as keyof typeof handlers]).not.toHaveBeenCalled();
      expect(handlers.onClickDetails).not.toHaveBeenCalled();
    });

    it('pressing the details button calls only onClickDetails', () => {
      const { handlers, details } = setup('include');

      renderer.act(() => details.props.onClick());

      expect(handlers.onClickDetails).toHaveBeenCalledTimes(1);
      expect(handlers.onIncludeHandler).not.toHaveBeenCalled();
      expect(handlers.onRemoveHandler).not.toHaveBeenCalled();
    });
  });

  describe('accessible names', () => {
    const render = (buttonVariant: 'include' | 'remove') => renderer.create(
      <IncludeRemoveQuestion
        buttonVariant={buttonVariant}
        onIncludeHandler={jest.fn()}
        onRemoveHandler={jest.fn()}
        onClickDetails={jest.fn()}
      />
    ).toJSON();

    // with no aria-label, a button is named by its content, which is its visible text
    it.each`
      buttonVariant | visible
      ${'include'}  | ${'Include question'}
      ${'remove'}   | ${'Remove question'}
    `('names the $buttonVariant button by its visible text, $visible', ({ buttonVariant, visible }) => {
      const tree = render(buttonVariant);
      const button = findAllNodes(tree, node => node.type === 'button' && node.props.className.includes(buttonVariant))[0];

      expect(button.props['aria-label']).toBeUndefined();
      expect(textOf(button)).toBe(visible);
    });

    it('names the details button by its visible text', () => {
      const [button] = findAllNodes(render('include'), node => node.type === 'button' && byClass('details')(node));

      expect(button.props['aria-label']).toBeUndefined();
      expect(textOf(button)).toBe('Details');
    });

    it('hides the icons from assistive technology and gives them no name', () => {
      const icons = findAllNodes(render('include'), node => node.type === 'svg');

      expect(icons).toHaveLength(2);
      icons.forEach(icon => {
        expect(icon.props['aria-label']).toBeUndefined();
        expect(icon.props['aria-hidden']).toBe('true');
      });
    });
  });
});

describe('IncludeRemoveQuestion focus ring', () => {
  // the ring is white (styles.ts) and sits inside the button, so it is measured against the fill
  it.each`
    variant            | fill
    ${'include'}       | ${colors.palette.mediumBlue}
    ${'remove'}        | ${colors.palette.orange}
    ${'details'}       | ${colors.palette.neutralDarker}
  `('is 3:1 or better against the $variant button fill', ({ fill }: { fill: string }) => {
    expect(contrastRatio(colors.palette.white, fill)).toBeGreaterThanOrEqual(3);
  });
});

