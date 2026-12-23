import 'jest-styled-components';
import renderer from 'react-test-renderer';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { QuestionBody } from './QuestionBody';
import { QuestionLevelFeedback } from './QuestionLevelFeedback';
import { ExerciseQuestionData } from '../types';
import { colors } from '../theme';
import { findAllNodes, findNode, textOf } from '../test/utils';

jest.mock('../hooks/useTypesetMath', () => ({
  useTypesetMath: () => jest.fn(),
}));

const freeResponse: ExerciseQuestionData = {
  id: '1',
  formats: ['free-response'],
  is_answer_order_important: false,
  stimulus_html: '',
  stem_html: 'Why?',
  collaborator_solutions: [],
  answers: [],
};

const multipleChoice: ExerciseQuestionData = {
  ...freeResponse,
  formats: ['multiple-choice'],
  answers: [
    { id: '1', content_html: 'True' },
    { id: '2', content_html: 'False' },
  ],
};

describe('QuestionBody', () => {
  describe('a free response under review, followed by a feedback region that is still empty', () => {
    const answerText = () => {
      const tree = renderer.create(
        <QuestionBody
          question={freeResponse}
          state={{ is_completed: true, canAnswer: false, free_response: 'A short answer.' }}
          previewMode
          onAnswerChange={() => undefined}
          feedback={<QuestionLevelFeedback />}
        />
      ).toJSON();
      return findNode(tree, node => node.props?.id === 'free-response-answer-1') as renderer.ReactTestRendererJSON;
    };

    it('still ends flush, since the region adds nothing to the page', () => {
      expect(answerText()).toHaveStyleRule('margin-bottom', '0', { modifier: ':last-child' });
      expect(answerText()).toHaveStyleRule('margin-bottom', '0', { modifier: ":has(+ [role='status']:last-child:empty)" });
    });
  });

  it('disables the free response input when the question cannot be answered', () => {
    const tree = renderer.create(
      <QuestionBody
        question={freeResponse}
        state={{ is_completed: false, canAnswer: false }}
        onAnswerChange={() => undefined}
      />
    );
    expect(tree.root.findByProps({ 'data-test-id': 'free-response-box' }).props.disabled).toBe(true);
  });

  it('leaves the free response input editable when it can be answered', () => {
    const tree = renderer.create(
      <QuestionBody
        question={freeResponse}
        state={{ is_completed: false, canAnswer: true }}
        onAnswerChange={() => undefined}
      />
    );
    expect(tree.root.findByProps({ 'data-test-id': 'free-response-box' }).props.disabled).toBe(false);
  });

  it('reports whether the response can be submitted', () => {
    const onStatusChange = jest.fn();
    renderer.act(() => {
      renderer.create(
        <QuestionBody
          question={multipleChoice}
          state={{ is_completed: false, canAnswer: true, answer_id: '1' }}
          onAnswerChange={() => undefined}
          onStatusChange={onStatusChange}
        />
      );
    });
    // reported on mount, so a footer is never briefly enabled against an empty response
    expect(onStatusChange).toHaveBeenCalledWith({ canSubmit: true });
  });

  it('refuses to submit an unanswered question, and says why', () => {
    let submit: (() => unknown) | undefined;
    let tree!: renderer.ReactTestRenderer;
    renderer.act(() => {
      tree = renderer.create(
        <QuestionBody
          question={multipleChoice}
          state={{ is_completed: false, canAnswer: true }}
          onAnswerChange={() => undefined}
          registerSubmit={(fn) => { submit = fn; }}
        />
      );
    });

    expect(submit).toBeDefined();

    let response;
    renderer.act(() => { response = submit ? submit() : undefined; });
    expect(response).toBeNull();

    const message = tree.root.findByProps({ className: 'validation-message' });
    expect(message.props.role).toEqual('alert');
  });

  describe('when a multiple choice question is completed', () => {
    it('keeps focus on the chosen radio and announces the result once', () => {
      const container = document.createElement('div');
      document.body.appendChild(container);
      const render = (state: React.ComponentProps<typeof QuestionBody>['state']) => act(() => {
        ReactDOM.render(
          <QuestionBody question={multipleChoice} state={state} onAnswerChange={() => undefined} />,
          container
        );
      });

      render({ is_completed: false, canAnswer: true, answer_id: '1' });
      const chosen = container.querySelector<HTMLInputElement>('input[type="radio"]') as HTMLInputElement;
      chosen.focus();
      expect(document.activeElement).toBe(chosen);

      render({
        is_completed: true, canAnswer: false, answer_id: '1', incorrectAnswerId: '1', correct_answer_id: '2',
      });

      expect(document.activeElement).toBe(chosen);
      container.querySelectorAll('input[type="radio"]').forEach(radio => {
        expect(radio.hasAttribute('disabled')).toBe(false);
        expect(radio.getAttribute('aria-disabled')).toBe('true');
      });
      const status = container.querySelectorAll('[role="status"]');
      expect(status).toHaveLength(1);
      expect(status[0].textContent).toBe('Choice A is incorrect. The correct answer is Choice B.');

      act(() => { ReactDOM.unmountComponentAtNode(container); });
      container.remove();
    });
  });

  describe('character limit', () => {
    const renderWithEffects = (element: Parameters<typeof renderer.create>[0]) => {
      let tree = undefined as renderer.ReactTestRenderer | undefined;
      renderer.act(() => { tree = renderer.create(element); });
      if (!tree) { throw new Error('the test renderer did not render'); }
      return tree;
    };

    const remainingCharactersIn = (tree: renderer.ReactTestRenderer) => {
      const label = tree.root.find((node) => node.type === 'span' && node.children.includes(' Remaining characters: '));
      const count = label.children[1];
      if (typeof count === 'string') { throw new Error('expected the remaining count in its own span'); }
      return count.children[0];
    };

    it('uses the limit for the question\'s response size', () => {
      const tree = renderWithEffects(
        <QuestionBody
          question={freeResponse}
          state={{ is_completed: false, canAnswer: true, free_response: 'café 😀' }}
          responseSize="long"
          onAnswerChange={() => undefined}
        />
      );
      expect(remainingCharactersIn(tree)).toEqual(`${10000 - 7}`);
    });

    it('uses the default limit for a response size without its own limit', () => {
      const tree = renderWithEffects(
        <QuestionBody
          question={freeResponse}
          state={{ is_completed: false, canAnswer: true }}
          responseSize="small"
          onAnswerChange={() => undefined}
        />
      );
      expect(remainingCharactersIn(tree)).toEqual('4000');
    });

    it('uses the default limit when the question has no response size', () => {
      const tree = renderWithEffects(
        <QuestionBody
          question={freeResponse}
          state={{ is_completed: false, canAnswer: true }}
          onAnswerChange={() => undefined}
        />
      );
      expect(remainingCharactersIn(tree)).toEqual('4000');
    });

    it('refuses to submit a response over the limit, and says why', () => {
      let submit: (() => unknown) | undefined;
      const onStatusChange = jest.fn();
      const tree = renderWithEffects(
        <QuestionBody
          question={freeResponse}
          state={{ is_completed: false, canAnswer: true, free_response: 'eight ch' }}
          characterLimitByResponseSize={{ default: 5 }}
          onAnswerChange={() => undefined}
          onStatusChange={onStatusChange}
          registerSubmit={(fn) => { submit = fn; }}
        />
      );

      expect(remainingCharactersIn(tree)).toEqual('-3');
      expect(onStatusChange).toHaveBeenCalledWith({ canSubmit: false, dirty: false });

      let response;
      renderer.act(() => { response = submit ? submit() : undefined; });
      expect(response).toBeNull();
      expect(JSON.stringify(tree.toJSON()))
        .toContain('Shorten your response to the character limit before submitting.');
    });
  });

  describe('the free response box', () => {
    const second: ExerciseQuestionData = { ...freeResponse, id: '2' };

    const render = (props: Partial<React.ComponentProps<typeof QuestionBody>> = {}) => {
      let tree!: renderer.ReactTestRenderer;
      renderer.act(() => {
        tree = renderer.create(
          <QuestionBody
            question={freeResponse}
            state={{ is_completed: false, canAnswer: true, free_response: '' }}
            onAnswerChange={() => undefined}
            {...props}
          />
        );
      });
      return tree;
    };

    const box = (tree: renderer.ReactTestRenderer) => tree.root.findByProps({ 'data-test-id': 'free-response-box' });
    const textOfId = (tree: renderer.ReactTestRenderer, id: string) =>
      textOf(findNode(tree.toJSON() as never, node => node.props?.id === id) || null);

    describe('its description', () => {
      it('is the remaining character count', () => {
        const tree = render({ characterLimitByResponseSize: { default: 50 } });
        const id = box(tree).props['aria-describedby'];

        expect(textOfId(tree, id)).toContain('Remaining characters: 50');
      });

      it('reads the count for the current response', () => {
        const tree = render({
          characterLimitByResponseSize: { default: 15 },
          state: { is_completed: false, canAnswer: true, free_response: 'one two three' },
        });

        expect(textOfId(tree, box(tree).props['aria-describedby'])).toContain('Remaining characters: 2');
      });

      it('includes the warning once the limit is reached', () => {
        const tree = render({
          characterLimitByResponseSize: { default: 13 },
          state: { is_completed: false, canAnswer: true, free_response: 'one two three' },
        });

        expect(textOfId(tree, box(tree).props['aria-describedby'])).toContain('Character limit reached');
      });

      describe('where the count is not shown', () => {
        const answerable = { is_completed: true, canAnswer: true, free_response: 'A response' };

        // a preview draws no count line, but a completed, answerable question still gets a box
        it('is left out of a preview, rather than pointing at nothing', () => {
          const tree = render({ previewMode: true, state: answerable });

          expect(box(tree).props['aria-describedby']).toBeUndefined();
        });

        it('only ever points at elements that are on the page, for its label as well', () => {
          const cases = [
            {},
            { state: answerable },
            { previewMode: true, state: answerable },
          ];

          cases.forEach((props) => {
            const tree = render(props);
            const ids = `${box(tree).props['aria-describedby'] ?? ''} ${box(tree).props['aria-labelledby'] ?? ''}`
              .split(' ').filter(Boolean);

            ids.forEach(id => expect(findNode(tree.toJSON() as never, node => node.props?.id === id)).toBeDefined());
          });
        });
      });

      it('is different for each question on the page', () => {
        let tree!: renderer.ReactTestRenderer;
        renderer.act(() => {
          tree = renderer.create(
            <>
              <QuestionBody question={freeResponse} state={{ is_completed: false, canAnswer: true }} onAnswerChange={() => undefined} />
              <QuestionBody question={second} state={{ is_completed: false, canAnswer: true }} onAnswerChange={() => undefined} />
            </>
          );
        });
        const boxes = tree.root.findAllByProps({ 'data-test-id': 'free-response-box' })
          .filter(node => typeof node.type !== 'string');
        const ids = boxes.map(node => node.props['aria-describedby']);

        expect(ids).toHaveLength(2);
        expect(ids[0]).not.toEqual(ids[1]);
        ids.forEach(id => expect(textOfId(tree, id)).toContain('Remaining characters'));
      });
    });

    describe('its name', () => {
      it('is the question it answers', () => {
        const tree = render({ question: { ...freeResponse, stem_html: 'Why is eleven prime?' } });
        const id = box(tree).props['aria-labelledby'];

        expect(id).toBeDefined();
        expect(textOfId(tree, id)).toBe('Why is eleven prime?');
        expect(box(tree).props['aria-label']).toBeUndefined();
      });

      it('is different for each question on the page', () => {
        let tree!: renderer.ReactTestRenderer;
        renderer.act(() => {
          tree = renderer.create(
            <>
              <QuestionBody question={{ ...freeResponse, stem_html: 'First question' }} state={{ is_completed: false, canAnswer: true }} onAnswerChange={() => undefined} />
              <QuestionBody question={{ ...second, stem_html: 'Second question' }} state={{ is_completed: false, canAnswer: true }} onAnswerChange={() => undefined} />
            </>
          );
        });
        const boxes = tree.root.findAllByProps({ 'data-test-id': 'free-response-box' })
          .filter(node => typeof node.type !== 'string');

        expect(boxes.map(node => textOfId(tree, node.props['aria-labelledby']))).toEqual(['First question', 'Second question']);
      });

      it('falls back to a plain name when the question has no stem', () => {
        const tree = render({ question: { ...freeResponse, stem_html: '' } });

        expect(box(tree).props['aria-labelledby']).toBeUndefined();
        expect(box(tree).props['aria-label']).toBe('Your response');
      });
    });

    describe('when a submission is refused', () => {
      const refuse = () => {
        let submit: (() => unknown) | undefined;
        const tree = render({ registerSubmit: (fn) => { submit = fn; } });

        expect(box(tree).props['aria-invalid']).toBeUndefined();
        expect(box(tree).props['aria-describedby']).toBe('free-response-count-1');

        renderer.act(() => { submit?.(); });
        return tree;
      };

      it('marks the box invalid and describes it by the message first, then the count', () => {
        const tree = refuse();

        expect(box(tree).props['aria-invalid']).toBe(true);
        expect(box(tree).props['aria-describedby']).toBe('free-response-error-1 free-response-count-1');
        expect(textOfId(tree, 'free-response-error-1')).toBe('Enter a response before submitting.');
      });

      it('clears the invalid state once the learner edits the response', () => {
        const tree = refuse();

        renderer.act(() => { box(tree).props.onChange({ target: { value: 'A reason' } }); });

        expect(box(tree).props['aria-invalid']).toBeUndefined();
        expect(box(tree).props['aria-describedby']).toBe('free-response-count-1');
      });
    });
  });

  describe('autosaved drafts', () => {
    const SUBMITTED = '2024-10-03T10:00:00.000Z';
    const DRAFT = '2024-10-03T10:55:00.000Z';

    it('shows the draft time when there is a draft of a submitted response', () => {
      const tree = renderer.create(
        <QuestionBody
          question={freeResponse}
          state={{
            is_completed: true, canAnswer: true, free_response: 'a draft',
            submissionTimestamp: SUBMITTED, draftTimestamp: DRAFT,
          }}
          onAnswerChange={() => undefined}
        />
      );
      const status = tree.root.findByProps({ className: 'last-submitted' });
      expect(status.children.join('')).toContain('Draft last saved');
    });

    it('cancels back to the submitted response rather than the draft', () => {
      const onAnswerChange = jest.fn();
      let cancel: (() => void) | undefined;
      renderer.act(() => {
        renderer.create(
          <QuestionBody
            question={freeResponse}
            state={{
              is_completed: true, canAnswer: true, free_response: 'a draft',
              submittedResponse: 'the submitted answer', draftTimestamp: DRAFT,
            }}
            needsSaved={true}
            onAnswerChange={onAnswerChange}
            registerCancel={(fn) => { cancel = fn; }}
          />
        );
      });

      renderer.act(() => { cancel?.(); });
      expect(onAnswerChange).toHaveBeenCalledWith(
        expect.objectContaining({ free_response: 'the submitted answer' })
      );
    });
  });

  describe('status announcements', () => {
    const FIRST_DRAFT = '2024-10-03T10:55:00.000Z';
    const SECOND_DRAFT = '2024-10-03T11:05:00.000Z';
    type State = React.ComponentProps<typeof QuestionBody>['state'];

    const mount = (initial: Partial<State> = {}) => {
      const container = document.createElement('div');
      document.body.appendChild(container);
      const render = (state: Partial<State>, question = freeResponse) => {
        act(() => {
          ReactDOM.render(
            <QuestionBody
              question={question}
              state={{ is_completed: false, canAnswer: true, free_response: '', ...state }}
              characterLimitByResponseSize={{ default: 10 }}
              onAnswerChange={() => undefined}
            />,
            container
          );
        });
      };
      render(initial);
      return {
        render,
        // the learner types in the box; the test then passes the new state in through `render`
        edit: () => act(() => {
          Simulate.change(container.querySelector('textarea') as HTMLTextAreaElement, { target: { value: 'typed' } } as never);
        }),
        region: () => container.querySelector('[role="status"]'),
        // the limit region comes first, the draft region second
        limitText: () => container.querySelectorAll('[role="status"]')[0]?.textContent,
        draftText: () => container.querySelectorAll('[role="status"]')[1]?.textContent,
        text: () => Array.from(container.querySelectorAll('[role="status"]')).map(r => r.textContent).filter(Boolean).join('. '),
        // changes to the regions that a screen reader would see, since the last call
        changes: (() => {
          const observer = new MutationObserver(() => undefined);
          container.querySelectorAll('[role="status"]').forEach(region =>
            observer.observe(region, { childList: true, characterData: true, subtree: true }));
          return () => observer.takeRecords().length;
        })(),
        cleanup: () => { act(() => { ReactDOM.unmountComponentAtNode(container); }); container.remove(); },
      };
    };

    it('has an empty status region from the first render, so a screen reader registers it', () => {
      const page = mount();
      expect(page.region()).not.toBeNull();
      expect(page.text()).toBe('');
      page.cleanup();
    });

    describe('the character limit', () => {
      it('does not announce typing below the limit', () => {
        const page = mount();
        page.edit();
        page.render({ free_response: 'abc' });
        page.render({ free_response: 'abcd' });
        page.render({ free_response: '123456789' });
        expect(page.text()).toBe('');
        page.cleanup();
      });

      it('announces when the limit is reached', () => {
        const page = mount({ free_response: '123456789' });
        page.edit();
        page.render({ free_response: '1234567890' });
        expect(page.text()).toBe('Character limit reached');
        page.cleanup();
      });

      it('announces when the limit is passed, including by a paste that skips past it', () => {
        const page = mount({ free_response: '12345' });
        page.edit();
        page.render({ free_response: '12345678901234' });
        expect(page.text()).toBe('Character limit exceeded');
        page.cleanup();
      });

      it('does not announce again while typing continues over the limit', () => {
        const page = mount({ free_response: '123456789' });
        page.edit();
        page.render({ free_response: '12345678901' });
        const region = page.region();
        page.changes();
        page.render({ free_response: '123456789012' });
        page.render({ free_response: '1234567890123' });
        expect(page.changes()).toBe(0);
        expect(page.text()).toBe('Character limit exceeded');
        expect(page.region()).toBe(region);
        page.cleanup();
      });

      it('clears when the response is back under the limit, so it can be announced again', () => {
        const page = mount({ free_response: '12345678901' });
        page.edit();
        page.render({ free_response: '12345' });
        expect(page.text()).toBe('');
        page.render({ free_response: '123456789012' });
        expect(page.text()).toBe('Character limit exceeded');
        page.cleanup();
      });

      // A host can apply the learner's first edit a render after the component notes that they typed.
      // Until the text changes, the limit state is the loaded one, which is not news.
      it('does not announce the loaded limit state before the first edit has changed the text', () => {
        const page = mount({ free_response: '12345678901' });
        page.edit();
        expect(page.text()).toBe('');
        page.render({ free_response: '12345' });
        expect(page.text()).toBe('');
        page.cleanup();
      });

      it('announces the limit when an edited response returns to its loaded text', () => {
        const page = mount({ free_response: '1234567890' });
        page.edit();
        page.render({ free_response: '123456789' });
        expect(page.text()).toBe('');
        page.render({ free_response: '1234567890' });
        expect(page.text()).toBe('Character limit reached');
        page.cleanup();
      });

      it('announces a loaded response that an edit has changed but left over the limit', () => {
        const page = mount({ free_response: '12345678901' });
        page.edit();
        page.render({ free_response: '123456789012' });
        expect(page.text()).toBe('Character limit exceeded');
        page.cleanup();
      });

      it('says nothing about a response that is already over the limit when the page loads', () => {
        const page = mount({ free_response: '12345678901' });
        page.render({ free_response: '123456789012' });
        expect(page.text()).toBe('');
        page.cleanup();
      });
    });

    describe('for an autosaved draft of a submitted response', () => {
      const submitted = { is_completed: true, canAnswer: true, free_response: 'an answer' };

      it('does not repeat the limit message when a draft is saved, or the draft message when the limit changes', () => {
        const over = { ...submitted, free_response: '12345678901' };
        const page = mount(over);
        page.edit();
        page.render({ ...over, free_response: '123456789012' });
        expect(page.limitText()).toBe('Character limit exceeded');
        page.changes();
        page.render({ ...over, free_response: '123456789012', draftTimestamp: FIRST_DRAFT });
        expect(page.draftText()).toContain('Draft saved at');
        expect(page.limitText()).toBe('Character limit exceeded');
        expect(page.changes()).toBe(1);
        page.render({ ...over, free_response: '12345', draftTimestamp: FIRST_DRAFT });
        expect(page.limitText()).toBe('');
        expect(page.draftText()).toContain('Draft saved at');
        expect(page.changes()).toBe(1);
        page.cleanup();
      });

      it('announces when a draft is saved', () => {
        const page = mount(submitted);
        page.edit();
        page.render({ ...submitted, draftTimestamp: FIRST_DRAFT });
        expect(page.text()).toContain('Draft saved at');
        page.cleanup();
      });

      // The spoken time includes seconds, so saves in the same minute are not worded the same.
      // A screen reader announces a live region only when its content changes.
      it('announces every save, including saves in the same minute', () => {
        const page = mount(submitted);
        page.edit();
        page.render({ ...submitted, draftTimestamp: '2024-10-03T10:55:00.000Z' });
        page.changes();

        page.render({ ...submitted, draftTimestamp: '2024-10-03T10:55:20.000Z' });
        expect(page.changes()).toBeGreaterThan(0);
        expect(page.text()).toContain('Draft saved at');

        page.render({ ...submitted, draftTimestamp: '2024-10-03T10:55:40.000Z' });
        expect(page.changes()).toBeGreaterThan(0);
        expect(page.text()).toContain('Draft saved at');
        page.cleanup();
      });

      it('announces a save and passing the limit when both happen in the same update', () => {
        const page = mount(submitted);
        page.edit();
        page.render({ ...submitted, free_response: '12345678901', draftTimestamp: FIRST_DRAFT });
        expect(page.text()).toContain('Character limit exceeded');
        expect(page.text()).toContain('Draft saved at');
        page.cleanup();
      });

      it('announces a save that comes with the response going back under the limit', () => {
        const page = mount({ ...submitted, free_response: '12345678901' });
        page.edit();
        page.render({ ...submitted, free_response: 'an answer', draftTimestamp: FIRST_DRAFT });
        expect(page.text()).toContain('Draft saved at');
        expect(page.text()).not.toContain('Character limit');
        page.cleanup();
      });

      it('says nothing for a draft that was already there when the page loaded', () => {
        const page = mount({ ...submitted, draftTimestamp: FIRST_DRAFT });
        expect(page.text()).toBe('');
        page.cleanup();
      });

      // The host may load the saved draft after the page has rendered. It looks the same as a new
      // save, but nothing was saved just now.
      it('says nothing for a saved draft that loads after the page, before the learner has typed', () => {
        const page = mount(submitted);
        page.render({ ...submitted, draftTimestamp: FIRST_DRAFT });
        expect(page.text()).toBe('');
        page.cleanup();
      });

      it('does not announce the earlier draft when the learner starts typing', () => {
        const page = mount(submitted);
        page.render({ ...submitted, draftTimestamp: FIRST_DRAFT });
        page.edit();
        page.render({ ...submitted, free_response: 'an ans', draftTimestamp: FIRST_DRAFT });
        expect(page.text()).toBe('');
        page.cleanup();
      });

      it('announces the first save after the learner types, once an earlier draft has loaded', () => {
        const page = mount(submitted);
        page.render({ ...submitted, draftTimestamp: FIRST_DRAFT });
        page.edit();
        page.render({ ...submitted, free_response: 'an ans', draftTimestamp: SECOND_DRAFT });
        expect(page.text()).toContain('Draft saved at');
        page.cleanup();
      });

      // A host can give the same component another question. What was typed or saved for the
      // first must not carry over.
      it('starts over when the component is given another question', () => {
        const second = { ...freeResponse, id: '2' };
        const page = mount(submitted);
        page.edit();
        page.render({ ...submitted, draftTimestamp: FIRST_DRAFT });
        expect(page.text()).toContain('Draft saved at');

        page.render({ ...submitted, free_response: 'other', draftTimestamp: SECOND_DRAFT }, second);
        expect(page.text()).toBe('');

        page.edit();
        page.render({ ...submitted, free_response: 'other!', draftTimestamp: '2024-10-03T12:00:00.000Z' }, second);
        expect(page.text()).toContain('Draft saved at');
        page.cleanup();
      });

      it('does not bring back an earlier question\'s announcement when the learner returns to it', () => {
        const second = { ...freeResponse, id: '2' };
        const page = mount(submitted);
        page.edit();
        page.render({ ...submitted, draftTimestamp: FIRST_DRAFT });
        expect(page.text()).toContain('Draft saved at');

        page.render({ ...submitted, free_response: 'other' }, second);
        page.render({ ...submitted, draftTimestamp: FIRST_DRAFT }, freeResponse);
        expect(page.text()).toBe('');
        page.cleanup();
      });
    });

    it('is not rendered in a preview, which has no box to type in', () => {
      const container = document.createElement('div');
      act(() => {
        ReactDOM.render(
          <QuestionBody
            question={freeResponse}
            state={{ is_completed: false, canAnswer: true }}
            previewMode={true}
            onAnswerChange={() => undefined}
          />,
          container
        );
      });
      expect(container.querySelector('[role="status"]')).toBeNull();
      act(() => { ReactDOM.unmountComponentAtNode(container); });
    });
  });

  describe('the info row under the box', () => {
    const infoRow = () => {
      const tree = renderer.create(
        <QuestionBody
          question={freeResponse}
          state={{ is_completed: false, canAnswer: true, free_response: '', draftTimestamp: undefined }}
          onAnswerChange={() => undefined}
        />
      );
      const row = findNode(tree.toJSON() as never, node =>
        node.type === 'div' && (node.children || []).some(child =>
          typeof child !== 'string' && child.props?.id === 'free-response-count-1'));
      if (!row) { throw new Error('the info row was not rendered'); }
      return row;
    };

    // A length unit (px, rem) stays the same size when the text is scaled, so lines overlap or clip.
    // A multiple of the element's own font size scales with it.
    it('sets line heights relative to the text, so they scale with the text size', () => {
      expect(infoRow()).toHaveStyleRule('line-height', '1.15');
      expect(infoRow()).not.toHaveStyleRule('line-height', expect.stringMatching(/(px|rem)$/), { modifier: 'div > span + span' });
    });

    it('sets the smaller text size on the row, so the lines in it are measured against that size', () => {
      expect(infoRow()).toHaveStyleRule('font-size', 'calc(1.4em / 1.8)');
    });
  });

  describe('the grading layout', () => {
    const layout = () => {
      const tree = renderer.create(
        <QuestionBody
          question={freeResponse}
          state={{ is_completed: true, canAnswer: false, free_response: 'The answer', score: { raw: 1, max: 2 } }}
          previewMode={true}
          onGradingSave={() => undefined}
          onAnswerChange={() => undefined}
        />
      );
      // the innermost element whose second child holds the grading panel is the layout row
      const row = findAllNodes(tree.toJSON() as never, node =>
        node.type === 'div' && node.children?.length === 2 &&
        typeof node.children[1] !== 'string' && textOf(node.children[1]).includes('Points')).pop();
      if (!row || typeof row.children?.[0] === 'string') { throw new Error('the grading layout was not rendered'); }
      return { row, answerColumn: row.children?.[0] as renderer.ReactTestRendererJSON };
    };

    // At 320px (400% zoom) or a large text size the answer and the panel cannot sit side by side.
    it('lets the grading panel drop below the answer when they do not fit', () => {
      expect(layout().row).toHaveStyleRule('flex-wrap', 'wrap');
    });

    it('lets the answer column shrink to the room there is, instead of staying as wide as its text', () => {
      expect(layout().answerColumn).toHaveStyleRule('min-width', '0');
    });
  });

  describe('the "Your answer" label', () => {
    const mount = (props: Partial<React.ComponentProps<typeof QuestionBody>> = {}) => {
      const container = document.createElement('div');
      document.body.appendChild(container);
      act(() => {
        ReactDOM.render(
          <QuestionBody
            question={freeResponse}
            state={{ is_completed: true, canAnswer: false, free_response: 'My answer' }}
            onAnswerChange={() => undefined}
            {...props}
          />,
          container
        );
      });
      return {
        container,
        cleanup: () => { act(() => { ReactDOM.unmountComponentAtNode(container); }); container.remove(); },
      };
    };

    it('names the group that holds the answer text', () => {
      const { container, cleanup } = mount();
      const answer = container.querySelector('#free-response-answer-1') as HTMLElement;
      const label = Array.from(container.querySelectorAll('div')).find(div => div.textContent === 'Your answer');

      expect(label).toBeDefined();
      expect(label?.id).toBeTruthy();
      expect(answer.getAttribute('role')).toBe('group');
      expect(answer.getAttribute('aria-labelledby')).toBe(label?.id);
      cleanup();
    });

    it('gives each question its own label id, so several can share a page', () => {
      const first = mount();
      const second = mount({ question: { ...freeResponse, id: '2' } });
      const ids = [first, second].map(({ container }) => container.querySelector('[aria-labelledby]')?.getAttribute('aria-labelledby'));

      expect(ids[0]).toBeTruthy();
      expect(ids[1]).toBeTruthy();
      expect(ids[0]).not.toBe(ids[1]);
      first.cleanup();
      second.cleanup();
    });

    it('is absent in a preview, so the answer is not left pointing at nothing', () => {
      const { container, cleanup } = mount({ previewMode: true });
      const answer = container.querySelector('#free-response-answer-1') as HTMLElement;

      expect(answer.hasAttribute('aria-labelledby')).toBe(false);
      expect(answer.hasAttribute('role')).toBe(false);
      cleanup();
    });
  });

  describe('the read more control', () => {
    const originalHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight');

    // jsdom does no layout, so make the answer look taller than its collapsed height
    beforeEach(() => {
      Object.defineProperty(Element.prototype, 'scrollHeight', { configurable: true, get: () => 1000 });
    });

    afterEach(() => {
      if (originalHeight) { Object.defineProperty(Element.prototype, 'scrollHeight', originalHeight); }
      else { Reflect.deleteProperty(Element.prototype, 'scrollHeight'); }
    });

    const mount = (props: Partial<React.ComponentProps<typeof QuestionBody>> = {}) => {
      const container = document.createElement('div');
      document.body.appendChild(container);
      act(() => {
        ReactDOM.render(
          <QuestionBody
            question={freeResponse}
            state={{ is_completed: true, canAnswer: false, free_response: 'A long answer' }}
            onAnswerChange={() => undefined}
            {...props}
          />,
          container
        );
      });
      return {
        container,
        button: () => container.querySelector('button') as HTMLButtonElement,
        cleanup: () => { act(() => { ReactDOM.unmountComponentAtNode(container); }); container.remove(); },
      };
    };

    it('says whether the answer is expanded', () => {
      const { button, cleanup } = mount();

      expect(button().getAttribute('aria-expanded')).toBe('false');
      act(() => { button().click(); });
      expect(button().getAttribute('aria-expanded')).toBe('true');
      act(() => { button().click(); });
      expect(button().getAttribute('aria-expanded')).toBe('false');
      cleanup();
    });

    it('points at the answer text it expands', () => {
      const { button, cleanup } = mount({ question: { ...freeResponse, id: 'exercise@1.2:3' } });
      const target = document.getElementById(button().getAttribute('aria-controls') as string);

      expect(target?.textContent).toBe('A long answer');
      cleanup();
    });

    it('keeps the visible words in its name and says which question it belongs to', () => {
      const { button, cleanup } = mount({ questionNumber: 2 });

      expect(button().textContent).toBe('show more');
      expect(button().getAttribute('aria-label')).toBe('Show more of the answer for question 2');
      act(() => { button().click(); });
      expect(button().textContent).toBe('show less');
      expect(button().getAttribute('aria-label')).toBe('Show less of the answer for question 2');
      cleanup();
    });

    it('still has a name when the question number is not known', () => {
      const { button, cleanup } = mount();

      expect(button().getAttribute('aria-label')).toBe('Show more of the answer');
      cleanup();
    });

    describe('when the answer changes size', () => {
      // jsdom has no layout or ResizeObserver, so the height is set by hand and the observer
      // is fired by hand: 400px overflows the collapsed height, 100px fits
      let height: number;
      let observers: Set<() => void>;
      let observed: Element[];

      beforeEach(() => {
        height = 100;
        observers = new Set();
        observed = [];
        // an element that has left the page has no height
        Object.defineProperty(Element.prototype, 'scrollHeight', {
          configurable: true,
          get(this: Element) { return this.isConnected ? height : 0; },
        });
        global.ResizeObserver = class {
          constructor(private callback: () => void) {}
          observe(node: Element) { observers.add(this.callback); observed.push(node); }
          unobserve() { observers.delete(this.callback); }
          disconnect() { observers.delete(this.callback); }
        } as unknown as typeof ResizeObserver;
      });

      afterEach(() => { Reflect.deleteProperty(global, 'ResizeObserver'); });

      const resizeTo = (next: number) => act(() => {
        height = next;
        observers.forEach(callback => callback());
      });

      it('shows "show more" when the answer grows past the collapsed height', () => {
        const { button, cleanup } = mount();
        expect(button()).toBeNull();

        resizeTo(400);
        expect(button().textContent).toBe('show more');
        cleanup();
      });

      it('hides "show more" when the answer shrinks to fit', () => {
        height = 400;
        const { button, cleanup } = mount();
        expect(button().textContent).toBe('show more');

        resizeTo(100);
        expect(button()).toBeNull();
        cleanup();
      });

      it('keeps "show less" while the answer is expanded', () => {
        height = 400;
        const { button, cleanup } = mount();
        act(() => { button().click(); });

        resizeTo(100);
        expect(button().textContent).toBe('show less');
        cleanup();
      });

      it('follows the answer when its element is replaced by a change of layout', () => {
        const { container, button, cleanup } = mount({ previewMode: true });
        expect(button()).toBeNull();

        // a grading widget switches the answer into a different parent, which remounts it
        act(() => {
          ReactDOM.render(
            <QuestionBody
              question={freeResponse}
              state={{ is_completed: true, canAnswer: false, free_response: 'A long answer' }}
              onAnswerChange={() => undefined}
              previewMode
              onGradingSave={() => undefined}
            />,
            container
          );
        });
        resizeTo(400);

        expect(button().textContent).toBe('show more');
        cleanup();
      });

      it('rechecks on a window resize where ResizeObserver is not available', () => {
        Reflect.deleteProperty(global, 'ResizeObserver');
        const { button, cleanup } = mount();
        expect(button()).toBeNull();

        height = 400;
        act(() => { window.dispatchEvent(new Event('resize')); });
        expect(button().textContent).toBe('show more');
        cleanup();
      });

      it('observes the answer\'s content, not the capped box around it, which stops growing at its cap', () => {
        const { cleanup } = mount();
        const answer = document.getElementById('free-response-answer-1') as HTMLElement;

        expect(observed).toHaveLength(1);
        expect(observed[0]).not.toBe(answer);
        expect(observed[0].parentElement).toBe(answer);
        cleanup();
      });

      it('stops observing when the answer is removed', () => {
        const { cleanup } = mount();
        expect(observers.size).toBe(1);

        cleanup();
        expect(observers.size).toBe(0);
      });
    });
  });

  describe('the notice icon', () => {
    const editable = (question: ExerciseQuestionData) => (
      <QuestionBody
        question={question}
        state={{ is_completed: false, canAnswer: true }}
        onAnswerChange={() => undefined}
      />
    );

    it('is hidden from assistive technology', () => {
      const tree = renderer.create(editable(freeResponse));
      const icons = tree.root.findAll(node => node.type === 'svg');

      expect(icons).toHaveLength(1);
      expect(icons[0].props['aria-hidden']).toBe('true');
    });

    it('sets its own text colour, readable on its own background', () => {
      const tree = renderer.create(editable(freeResponse)).toJSON() as renderer.ReactTestRendererJSON;
      const notice = findNode(tree, node => !!node.children?.some(child => typeof child === 'string' && child.startsWith('You can come back')));
      const luminance = (hex: string) => {
        const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
          .map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [lighter, darker] = [colors.notice.background, colors.palette.neutralDarker]
        .map(luminance).sort((x, y) => y - x);

      expect(notice).toHaveStyleRule('color', colors.palette.neutralDarker);
      expect(notice).toHaveStyleRule('background-color', colors.notice.background);
      expect((lighter + 0.05) / (darker + 0.05)).toBeGreaterThanOrEqual(4.5);
    });

    it('carries no ids, so several can share a page', () => {
      const tree = renderer.create(<>{editable(freeResponse)}{editable({ ...freeResponse, id: '2' })}</>);
      const icons = tree.root.findAll(node => node.type === 'svg');

      expect(icons).toHaveLength(2);
      icons.forEach(icon => expect(icon.findAll(node => node.props.id !== undefined)).toHaveLength(0));
    });
  });
});
