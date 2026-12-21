import 'jest-styled-components';
import renderer from 'react-test-renderer';
import { StepCardFooter } from './StepCardFooter';

const footer = () => renderer.create(<StepCardFooter />).toJSON();

describe('StepCardFooter buttons', () => {
  it('sizes buttons in rem, so enlarged text gets larger buttons', () => {
    const tree = footer();
    expect(tree).toHaveStyleRule('width', '16rem', { modifier: 'button' });
    expect(tree).toHaveStyleRule('min-height', '4.8rem', { modifier: 'button' });
    expect(tree).toHaveStyleRule('width', '10rem', { modifier: '.controls button + button' });
  });

  it('lets a button grow taller than its minimum, rather than clipping a wrapped label', () => {
    const tree = footer();
    expect(tree).toHaveStyleRule('height', 'auto', { modifier: 'button' });
    expect(tree).not.toHaveStyleRule('height', expect.stringMatching(/px$/), { modifier: 'button' });
  });

  it('keeps a button inside the footer when it is wider than the footer', () => {
    const tree = footer();
    expect(tree).toHaveStyleRule('max-width', '100%', { modifier: 'button' });
    expect(tree).toHaveStyleRule('max-width', '100%', { modifier: '.controls' });
    expect(tree).toHaveStyleRule('min-width', '0', { modifier: '> *' });
  });

  it('does not stretch a lone button to the height of the row', () => {
    expect(footer()).toHaveStyleRule('align-self', 'flex-start', { modifier: 'button' });
  });

  it('breaks a long word in a label rather than overflowing the button', () => {
    expect(footer()).toHaveStyleRule('overflow-wrap', 'anywhere', { modifier: 'button' });
  });
});
