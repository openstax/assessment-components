import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { createMediaModalManager } from './modalManager';

describe('createMediaModalManager', () => {
  let container: HTMLDivElement;
  let manager: ReturnType<typeof createMediaModalManager>;

  const pressEscape = () => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => { document.dispatchEvent(event); });
    return event;
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    manager = createMediaModalManager();
    const { MediaModalPortal } = manager;
    act(() => { ReactDOM.render(<MediaModalPortal />, container); });
  });

  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  it('closes on Escape and marks the event as handled', () => {
    act(() => { manager.open(<img src="test.png" alt="test" />); });
    expect(document.body.querySelector('img[alt="test"]')).not.toBeNull();

    const event = pressEscape();

    expect(event.defaultPrevented).toBe(true);
    expect(document.body.querySelector('img[alt="test"]')).toBeNull();
  });

  it('does not handle Escape when the modal is closed', () => {
    const event = pressEscape();

    expect(event.defaultPrevented).toBe(false);
  });
});
