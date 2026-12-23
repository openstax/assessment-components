import ReactDOM from 'react-dom';
import { act as domAct } from 'react-dom/test-utils';
import renderer, { act } from 'react-test-renderer';
import MediaModal from './MediaModal';

// jsdom has no layout, so tabbable's default displayCheck treats every element as hidden.
jest.mock('tabbable', () => {
  const actual = jest.requireActual('tabbable');
  return {
    ...actual,
    tabbable: (container: Element, options?: object) =>
      actual.tabbable(container, { ...options, displayCheck: 'none' }),
  };
});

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

  it('renders correctly when isOpen is true', () => {
    const tree = renderMediaModal(true).toJSON();
    expect(tree).toMatchSnapshot();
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
  it('matches snapshot', () => {
    const tree = renderer.create(
    <MediaModal isOpen={true} onClose={mockClose}>
      <div>Test Content</div>
    </MediaModal>
    ).toJSON();
    expect(tree).toMatchSnapshot();
  });

});

describe('MediaModal focus trap', () => {
  let container: HTMLDivElement;

  const render = (children: React.ReactNode) => {
    domAct(() => {
      ReactDOM.render(
        <MediaModal isOpen={true} onClose={jest.fn()}>{children}</MediaModal>,
        container
      );
    });
  };

  const pressTab = (shiftKey = false) => {
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
    domAct(() => { document.dispatchEvent(event); });
    return event;
  };

  const closeButton = () => container.querySelector<HTMLElement>('button[aria-label="Close media preview"]');

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    domAct(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  it('focuses the first control when opened', () => {
    render(<button>Inner</button>);

    expect(document.activeElement).toBe(closeButton());
  });

  it('wraps Shift+Tab on the first control to the last', () => {
    render(<button>Inner</button>);

    const event = pressTab(true);

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement?.textContent).toBe('Inner');
  });

  it('wraps Tab on the last control to the first', () => {
    render(<button>Inner</button>);
    container.querySelector<HTMLElement>('button:not([aria-label])')?.focus();

    const event = pressTab();

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(closeButton());
  });

  it('includes links in the trap', () => {
    render(<a href="#source">Source</a>);

    pressTab(true);
    expect(document.activeElement?.textContent).toBe('Source');

    const event = pressTab();
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(closeButton());
  });

  it('uses a control added after opening as the new last wrap point', () => {
    render(<button>Inner</button>);
    render(<><button>Inner</button><button>Added</button></>);

    pressTab(true);
    expect(document.activeElement?.textContent).toBe('Added');

    const event = pressTab();
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(closeButton());
  });
});
