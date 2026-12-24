import 'jest-styled-components';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import renderer, { ReactTestRendererJSON } from 'react-test-renderer';
import MediaModal from './MediaModal';
import { contrastRatio, findAllNodes, findNode, overWhite, textOf } from '../test/utils';

describe('MediaModal', () => {
  const mockClose = jest.fn();

  const renderMediaModal = (isOpen: boolean) =>
    renderer.create(
      <MediaModal isOpen={isOpen} onClose={mockClose}>
        <div>Test Content</div>
      </MediaModal>
    );

  beforeEach(() => {
    mockClose.mockReset();
  });

  it('does not render when isOpen is false', () => {
    const tree = renderMediaModal(false).toJSON();
    expect(tree).toBeNull();
  });

  describe('when open', () => {
    const open = () => renderMediaModal(true).toJSON();
    const dialogOf = (tree: ReturnType<typeof open>) => {
      const dialog = findNode(tree, node => node.props.role === 'dialog');
      if (!dialog) { throw new Error('dialog not found'); }
      return dialog;
    };

    it('is a modal dialog around its content', () => {
      const dialog = dialogOf(open());

      expect(dialog.props['aria-modal']).toBe('true');
      expect(textOf(dialog)).toBe('Test Content');
    });

    it('has a close button named "Close media preview", with its icon the only content', () => {
      const [button, ...others] = findAllNodes(open(), node => node.type === 'button');

      expect(others).toHaveLength(0);
      expect(button.props['aria-label']).toBe('Close media preview');
      expect(textOf(button)).toBe('');
      expect(findAllNodes(button, node => node.type === 'svg')).toHaveLength(1);
    });

    it('covers the viewport above the page', () => {
      const overlay = open();

      expect(overlay).toHaveStyleRule('position', 'fixed');
      expect(overlay).toHaveStyleRule('inset', '0');
      expect(overlay).toHaveStyleRule('z-index', '1000');
    });

    const containerOf = (tree: ReturnType<typeof open>) => {
      const container = findNode(tree, node => node.props.tabIndex === -1);
      if (!container) { throw new Error('content container not found'); }
      return container;
    };
    const contentOf = (tree: ReturnType<typeof open>) =>
      (containerOf(tree).children as ReactTestRendererJSON[]).find(node => node.type === 'div') as ReactTestRendererJSON;

    it('keeps its content within the viewport, scrolling when it is larger', () => {
      const content = contentOf(open());

      expect(textOf(content)).toBe('Test Content');
      expect(content).toHaveStyleRule('max-width', '100vw');
      expect(content).toHaveStyleRule('overflow', 'auto');
    });

    it('positions the close button against the content', () => {
      const tree = open();
      const [button] = findAllNodes(tree, node => node.type === 'button');

      expect(containerOf(tree)).toHaveStyleRule('position', 'relative');
      expect(button).toHaveStyleRule('position', 'absolute');
    });

    it('lets clicks through the space around the content, while the content takes them', () => {
      const tree = open();

      expect(dialogOf(tree)).toHaveStyleRule('pointer-events', 'none');
      expect(containerOf(tree)).toHaveStyleRule('pointer-events', 'auto');
    });

    it('calls onClose when overlay is clicked', () => {
      const component = renderMediaModal(true);

      const overlay = component.root
        .findAllByType('div')
        .find(el => el.props.onClick === mockClose);
      if (!overlay) {
        throw new Error('Overlay div not found');
      }

      act(() => {
        overlay.props.onClick();
      });

      expect(mockClose).toHaveBeenCalled();
    });

    it('calls onClose when close button is clicked', () => {
      const component = renderMediaModal(true);

      const closeButton = component.root.findAllByType('button')[0];

      act(() => {
        closeButton.props.onClick();
      });

      expect(mockClose).toHaveBeenCalled();
    });
  });

  describe('in the page', () => {
    let container: HTMLDivElement;

    beforeEach(() => {
      container = document.createElement('div');
      document.body.appendChild(container);
      act(() => {
        ReactDOM.render(
          <MediaModal isOpen={true} onClose={mockClose}><button type="button">Inside</button></MediaModal>,
          container
        );
      });
    });

    afterEach(() => {
      act(() => { ReactDOM.unmountComponentAtNode(container); });
      container.remove();
    });

    const find = (selector: string) => {
      const element = container.querySelector<HTMLElement>(selector);
      if (!element) { throw new Error(`${selector} not found`); }
      return element;
    };
    const closeButton = () => find('[aria-label="Close media preview"]');
    const inside = () => find('button:not([aria-label])');
    const press = (target: Element, init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
      act(() => { target.dispatchEvent(event); });
      return event;
    };

    // the overlay is partly transparent, so it is measured over a white page, the worst case
    it('is dark enough that the white close icon is 3:1 or better against it', () => {
      const overlay = find('[role="dialog"]').parentElement as HTMLElement;

      expect(contrastRatio('#ffffff', overWhite(getComputedStyle(overlay).backgroundColor))).toBeGreaterThanOrEqual(3);
    });

    it('leaves room in the viewport for the close button, wholly above the content', () => {
      const button = getComputedStyle(closeButton());
      const content = getComputedStyle(closeButton().nextElementSibling as Element);
      const offset = -parseFloat(button.top);
      const reserved = parseFloat(content.maxHeight.replace('calc(100vh - ', ''));

      expect(offset).toBeGreaterThanOrEqual(parseFloat(button.height));
      // the content is centred, so only half of the reserved height is above it
      expect(reserved / 2).toBeGreaterThanOrEqual(offset);
    });

    it('moves focus to the close button when it opens', () => {
      expect(document.activeElement).toBe(closeButton());
    });

    it('does not close when its content is clicked', () => {
      act(() => { Simulate.click(inside()); });

      expect(mockClose).not.toHaveBeenCalled();
    });

    it('keeps Tab inside: from the last control it wraps to the first', () => {
      inside().focus();
      const event = press(inside(), { key: 'Tab' });

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(closeButton());
    });

    it('keeps Shift+Tab inside: from the first control it wraps to the last', () => {
      closeButton().focus();
      const event = press(closeButton(), { key: 'Tab', shiftKey: true });

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(inside());
    });

    it('leaves Tab alone between the first and last controls', () => {
      closeButton().focus();
      const event = press(closeButton(), { key: 'Tab' });

      expect(event.defaultPrevented).toBe(false);
    });
  });
});
