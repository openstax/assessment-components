import 'jest-styled-components';
import renderer from 'react-test-renderer';
import { ExerciseHeaderIcons, ExerciseIcons } from './ExerciseHeaderIcons';
import { findAllNodes, findNode, textOf } from '../test/utils';

type Json = renderer.ReactTestRendererJSON;

const itemsOf = (icons: ExerciseIcons) => {
  const tree = renderer.create(<ExerciseHeaderIcons icons={icons} />).toJSON() as Json;
  return findAllNodes(tree, node => typeof node.props?.['aria-label'] === 'string');
};

const topic = { url: 'https://openstax.org/topic' };
const errata = { url: 'https://openstax.org/errata' };

const multipleChoice = 'Select the best answer from the given list of distractors. Your instructor may or may not allow multiple attempts.';
const twoStep = 'In a two-step question, OpenStax asks for your own answer first, then gives multiple-choice options to help you assess your learnings. Recalling the answer to a question from memory helps you to retain things longer.';

const desktopMedia = { media: '(min-width:1000px)' };
const tabletMedia = { media: '(max-width:999px)' };
const mobileMedia = { media: '(max-width:600px)' };

describe('ExerciseHeaderIcons', () => {
  it('renders no icons for no icon settings', () => {
    expect(itemsOf({})).toEqual([]);
  });

  it('links to the topic in the textbook, in a new tab, named for what it does', () => {
    const [item, ...others] = itemsOf({ topic });

    expect(others).toEqual([]);
    expect(item.type).toBe('a');
    expect(item.props.href).toBe(topic.url);
    expect(item.props.target).toBe('_blank');
    expect(item.props['aria-label']).toBe('View topic in textbook');
  });

  it('links to the errata form, in a new tab, named for what it does', () => {
    const [item, ...others] = itemsOf({ errata });

    expect(others).toEqual([]);
    expect(item.type).toBe('a');
    expect(item.props.href).toBe(errata.url);
    expect(item.props.target).toBe('_blank');
    expect(item.props['aria-label']).toBe('Suggest a correction');
  });

  it('lists the topic, errata and info icons in that order', () => {
    const items = itemsOf({ info: { type: 'multiple-choice' }, errata, topic });

    expect(items.map(item => item.props['aria-label'])).toEqual(['View topic in textbook', 'Suggest a correction', multipleChoice]);
  });

  it.each([
    ['multiple-choice', multipleChoice],
    ['two-step', twoStep],
  ] as const)('explains a %s question, and is not a link', (type, explanation) => {
    const [item, ...others] = itemsOf({ info: { type } });

    expect(others).toEqual([]);
    expect(item.props['aria-label']).toBe(explanation);
    expect(item.props.href).toBeUndefined();
    expect(textOf(findNode(item, node => String(node.props?.className || '').includes('content')) ?? null)).toBe(explanation);
  });

  it.each([
    ['a free-response type', { type: 'free-response' as const }],
    ['no type', {}],
  ])('has no info icon for %s', (_name, info) => {
    expect(itemsOf({ info })).toEqual([]);
  });

  it('hides the icon image from assistive technology', () => {
    const [item] = itemsOf({ topic });

    expect(findNode(item, node => node.type === 'svg')?.props['aria-hidden']).toBe('true');
  });

  describe('where it shows', () => {
    it('shows on desktop only when no location is given', () => {
      const [item] = itemsOf({ topic });

      expect(item).not.toHaveStyleRule('display', 'none', desktopMedia);
      expect(item).not.toHaveStyleRule('display', 'none', tabletMedia);
      expect(item).toHaveStyleRule('display', 'none', mobileMedia);
    });

    it('hides on desktop and tablet when the header setting turns desktop off', () => {
      const [item] = itemsOf({ topic: { ...topic, location: { header: { desktop: false, mobile: true } } } });

      expect(item).toHaveStyleRule('display', 'none', desktopMedia);
      expect(item).toHaveStyleRule('display', 'none', tabletMedia);
      expect(item).not.toHaveStyleRule('display', 'none', mobileMedia);
    });

    it('settles each icon on its own setting', () => {
      const [topicItem, errataItem] = itemsOf({
        topic: { ...topic, location: { header: { desktop: false, mobile: true } } },
        errata,
      });

      expect(topicItem).toHaveStyleRule('display', 'none', desktopMedia);
      expect(errataItem).not.toHaveStyleRule('display', 'none', desktopMedia);
    });

    it('settles the errata icon on its own setting', () => {
      const [topicItem, errataItem] = itemsOf({
        topic,
        errata: { ...errata, location: { header: { desktop: false, mobile: true } } },
      });

      expect(topicItem).not.toHaveStyleRule('display', 'none', desktopMedia);
      expect(errataItem).toHaveStyleRule('display', 'none', desktopMedia);
    });

    it('follows the setting for the info icon too', () => {
      const [item] = itemsOf({ info: { type: 'two-step', location: { header: { desktop: false, mobile: true } } } });

      expect(item).toHaveStyleRule('display', 'none', desktopMedia);
    });
  });
});
