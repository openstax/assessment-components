import 'jest-styled-components';
import renderer from 'react-test-renderer';
import { IncludeRemoveQuestion } from './IncludeRemoveQuestion/index';
import { colors } from '../theme';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { byClass, declarationsOf, findAllNodes, textOf } from '../test/utils';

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
      const { action, icons, tree } = setup(buttonVariant);

      const [button] = findAllNodes(tree, node => node.type === 'button');
      const [svg] = findAllNodes(tree, node => node.type === 'svg');

      expect(action.props.className).toContain(buttonVariant);
      expect(button).toHaveStyleRule('background-color', colour, { modifier: `&.${buttonVariant}` });
      expect(icons[0].props['data-icon']).toBe(icon);
      expect(svg).toHaveStyleRule('color', colour, { modifier: `&.${buttonVariant}` });
    });

    it('shows an ellipsis icon on the details button in both variants', () => {
      (['include', 'remove'] as const).forEach(buttonVariant => {
        const { details, icons } = setup(buttonVariant);

        expect(details.props.className).toContain('details');
        expect(icons[1].props['data-icon']).toBe('ellipsis');
      });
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
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  // the ring is white (styles.ts) and sits inside the button, so it is measured against the fill
  it.each`
    variant            | fill
    ${'include'}       | ${colors.palette.mediumBlue}
    ${'remove'}        | ${colors.palette.orange}
    ${'details'}       | ${colors.palette.neutralDarker}
  `('is 3:1 or better against the $variant button fill', ({ fill }: { fill: string }) => {
    expect(contrast(colors.palette.white, fill)).toBeGreaterThanOrEqual(3);
  });
});

describe('IncludeRemoveQuestion look', () => {
  let container: HTMLDivElement;

  const render = (buttonVariant: 'include' | 'remove') => {
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
      ReactDOM.render(
        <IncludeRemoveQuestion buttonVariant={buttonVariant} onIncludeHandler={jest.fn()} onRemoveHandler={jest.fn()} />,
        container
      );
    });
  };

  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  it('sizes the button and gives it a hover shadow and a focus ring', () => {
    render('include');
    const button = container.querySelector('button.include') as HTMLElement;

    expect(declarationsOf(button, ['&', '&:hover', '&:focus-visible', '& span'])).toMatchSnapshot();
  });

  it('draws the icon as a white circle above the label', () => {
    render('include');
    const icon = container.querySelector('svg') as SVGElement;

    expect(declarationsOf(icon, ['&'])).toMatchSnapshot();
  });

  it('draws the plus, minus and ellipsis icons', () => {
    const shapes: Record<string, unknown> = {};

    (['include', 'remove'] as const).forEach(variant => {
      render(variant);
      container.querySelectorAll('svg').forEach(icon => {
        shapes[String(icon.getAttribute('data-icon'))] = {
          classes: Array.from(icon.classList).filter(name => name.startsWith('fa') || name.startsWith('svg-inline')),
          viewBox: icon.getAttribute('viewBox'),
          path: icon.querySelector('path')?.getAttribute('d'),
        };
      });
      act(() => { ReactDOM.unmountComponentAtNode(container); });
      container.remove();
    });

    expect(shapes).toMatchSnapshot();
  });
});
