import { AssessmentSectionContext } from '../hooks/useAssessmentSection';
import renderer from 'react-test-renderer';

export const findByTestId = (instance: renderer.ReactTestInstance, id: string) =>
  instance.findByProps({'data-test-id': id});

type Json = renderer.ReactTestRendererJSON;
export type Rendered = Json | Json[] | null;

export const isJson = (node: unknown): node is Json =>
  typeof node === 'object' && node !== null && !Array.isArray(node);

// Helpers for asserting what a test actually names, instead of snapshotting the whole tree and
// hoping a reviewer spots the one line that matters. A whole-tree snapshot also churns whenever
// any unrelated component below it changes, which is what motivated these.

/**
 * The visible text of a rendered subtree, including content this library injects with
 * `dangerouslySetInnerHTML` (`Content` and friends), which is not part of `children`.
 */
export const textOf = (node: Rendered): string => {
  if (node === null) { return ''; }
  if (Array.isArray(node)) { return node.map(textOf).join(''); }
  const html = node.props?.dangerouslySetInnerHTML?.__html;
  return (typeof html === 'string' ? html : '')
    + (node.children || []).map(child => isJson(child) ? textOf(child) : child).join('');
};

/** Depth-first search for the first node matching `match`. */
export const findNode = (node: Rendered, match: (node: Json) => boolean): Json | undefined => {
  if (node === null) { return undefined; }
  if (Array.isArray(node)) {
    return node.reduce<Json | undefined>((found, child) => found || findNode(child, match), undefined);
  }
  if (match(node)) { return node; }
  return (node.children || []).reduce<Json | undefined>(
    (found, child) => found || (isJson(child) ? findNode(child, match) : undefined), undefined);
};

/** Every node matching `match`, in document order. */
export const findAllNodes = (node: Rendered, match: (node: Json) => boolean): Json[] => {
  if (node === null) { return []; }
  if (Array.isArray(node)) { return node.flatMap(child => findAllNodes(child, match)); }
  const here = match(node) ? [node] : [];
  return here.concat((node.children || []).flatMap(child => isJson(child) ? findAllNodes(child, match) : []));
};

/** className is a token list, and styled-components adds its own generated class to it. */
export const byClass = (className: string) => (node: Json) =>
  String(node.props?.className || '').split(/\s+/).includes(className);

export const byTestId = (id: string) => (node: Json) => node.props?.['data-test-id'] === id;

/** The text of the single node carrying `data-test-id`, or undefined when it is not rendered. */
export const textOfTestId = (tree: Rendered, id: string): string | undefined => {
  const node = findNode(tree, byTestId(id));
  return node && textOf(node);
};

/**
 * Draws an element as part of an `Assessment`'s section, with ids formatted plainly so a test can
 * name them: `section`, `section-scroll-target`, and `item-<id>` numbered from `numbers`.
 */
export const inAssessmentSection = (element: JSX.Element, numbers: Record<string, number> = {}) =>
  <AssessmentSectionContext.Provider value={{
    sectionDomId: 'section',
    sectionScrollTargetId: 'section-scroll-target',
    itemDomId: id => `item-${id}`,
    itemNumber: id => numbers[id],
  }}>
    {element}
  </AssessmentSectionContext.Provider>;

const withoutVendorPrefixes = (cssText: string) =>
  cssText.split(';').map(declaration => declaration.trim()).filter(declaration => declaration && !declaration.startsWith('-')).join('; ') + ';';

/**
 * The declarations of the named style rules that a styled component generated for `element`, by
 * selector, with the element's generated class written as `&` and vendor-prefixed duplicates left
 * out. A snapshot of the result changes only when those rules do. Throws when a named rule does
 * not exist.
 */
export const declarationsOf = (element: Element, selectors: string[]) => {
  const classes = Array.from(element.classList);
  const generated = classes[classes.findIndex(name => name.startsWith('sc-')) + 1];
  const found: Record<string, string> = {};

  Array.from(document.styleSheets).forEach(sheet => Array.from(sheet.cssRules).forEach(rule => {
    if (!(rule instanceof CSSStyleRule)) { return; }
    rule.selectorText.split(',').forEach(selector => {
      const name = selector.trim().split(`.${generated}`).join('&');
      if (selectors.includes(name)) { found[name] = withoutVendorPrefixes(rule.style.cssText); }
    });
  }));

  const missing = selectors.filter(selector => !(selector in found));
  if (missing.length) { throw new Error(`No style rule for ${missing.join(', ')} on ${element.className}`); }
  return Object.fromEntries(selectors.map(selector => [selector, found[selector]]));
};
