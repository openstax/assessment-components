import 'jest-styled-components';
import renderer from 'react-test-renderer';
import { ExerciseToolbar } from './ExerciseToolbar';
import { ExerciseIcons } from './Exercise';
import { findAllNodes, findNode, textOf, Rendered } from '../test/utils';

const toolbarOf = (icons: ExerciseIcons) => renderer.create(<ExerciseToolbar icons={icons} />).toJSON() as renderer.ReactTestRendererJSON;
const linksOf = (toolbar: Rendered) => findAllNodes(toolbar, node => node.type === 'a');

const topic = { url: 'https://openstax.org/topic' };
const errata = { url: 'https://openstax.org/errata' };

const desktopMedia = { media: '(min-width:1000px)' };
const tabletMedia = { media: '(max-width:999px)' };
const mobileMedia = { media: '(max-width:600px)' };

describe('ExerciseToolbar', () => {
  it('renders nothing without icons', () => {
    expect(renderer.create(<ExerciseToolbar />).toJSON()).toMatchInlineSnapshot(`null`);
  });

  it('links to the topic in the textbook, in a new tab, with its label text', () => {
    const [link, ...others] = linksOf(toolbarOf({ topic }));

    expect(others).toEqual([]);
    expect(link.props.href).toBe(topic.url);
    expect(link.props.target).toBe('_blank');
    expect(textOf(link)).toBe('View topic in textbook');
  });

  it('links to the errata form, in a new tab, with its label text', () => {
    const [link, ...others] = linksOf(toolbarOf({ errata }));

    expect(others).toEqual([]);
    expect(link.props.href).toBe(errata.url);
    expect(link.props.target).toBe('_blank');
    expect(textOf(link)).toBe('Suggest a correction');
  });

  it('lists the topic link before the errata link', () => {
    const links = linksOf(toolbarOf({ errata, topic }));

    expect(links.map(link => link.props.href)).toEqual([topic.url, errata.url]);
  });

  it('makes no link for an icon that has no url, such as the info icon', () => {
    expect(linksOf(toolbarOf({ info: { type: 'multiple-choice' } }))).toEqual([]);
  });

  it('hides the icon image from assistive technology, leaving the label to name the link', () => {
    const [link] = linksOf(toolbarOf({ topic }));
    const image = findNode(link, node => node.type === 'svg');

    expect(image?.props['aria-hidden']).toBe('true');
  });

  describe('where it shows', () => {
    it('shows on mobile only when no location is given', () => {
      const toolbar = toolbarOf({ topic, errata });

      expect(toolbar).toHaveStyleRule('display', 'none', desktopMedia);
      expect(toolbar).toHaveStyleRule('display', 'none', tabletMedia);
      expect(toolbar).toHaveStyleRule('flex-direction', 'row', mobileMedia);
      expect(toolbar).toHaveStyleRule('display', 'flex', mobileMedia);
    });

    it('shows on desktop when an icon asks for it', () => {
      const toolbar = toolbarOf({ topic: { ...topic, location: { toolbar: { desktop: true, mobile: false } } } });

      expect(toolbar).not.toHaveStyleRule('display', 'none', desktopMedia);
    });

    it('does not take the mobile layout when no icon wants the mobile toolbar', () => {
      const toolbar = toolbarOf({ topic: { ...topic, location: { toolbar: { desktop: true, mobile: false } } } });

      expect(toolbar).not.toHaveStyleRule('flex-direction', 'row', mobileMedia);
    });

    it('shows when any one icon asks for it', () => {
      const toolbar = toolbarOf({
        topic: { ...topic, location: { toolbar: { desktop: false, mobile: false } } },
        errata: { ...errata, location: { toolbar: { desktop: true, mobile: true } } },
      });

      expect(toolbar).not.toHaveStyleRule('display', 'none', desktopMedia);
      expect(toolbar).toHaveStyleRule('flex-direction', 'row', mobileMedia);
    });
  });
});
