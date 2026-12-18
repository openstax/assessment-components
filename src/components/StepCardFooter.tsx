import { colors, breakpoints } from "../theme";
import styled, { css } from "styled-components";
import { CompactDisplayProps } from "./compactDisplay";

export const StepCardFooter = styled.div<CompactDisplayProps>`
    /* the gutter comes from the card, see InnerStepCard. No top padding: the space above the
       buttons is the inner row's, the same at every width. */
    padding: 0 var(--step-card-gutter) var(--step-card-gutter-bottom);
    border-top: 1px solid ${colors.palette.pale};
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    font-size: calc(1.6em / 1.8);
    line-height: calc(2em / 1.6);
    overflow: auto;

    > * {
        flex-grow: 1;
    }

    button {
        width: 160px;
        height: 48px;
    }

    .step-card-footer-inner {
        padding-top: 32px;
        display: flex;
        justify-content: space-between;
        gap: 1.6rem;

        ${breakpoints.mobile`
            flex-wrap: wrap;
        `}
    }

    .points {
        /* a long unbroken word in a grader's feedback would otherwise set this region's
           minimum width and push the controls past the card. \`anywhere\`, unlike
           \`break-word\`, lowers that minimum width too. */
        overflow-wrap: anywhere;

        .attempts-left {
          color: #B03808;
          font-weight: bold;
        }
    }

    /* Only the feedback's live region, still empty: it stays in the page for a screen reader, but
       out of the flex layout, so it adds no gap beside the controls. */
    .points:has(> :only-child:empty) {
        position: absolute;
    }

    .controls {
        display: flex;
        /* when the buttons do not fit on one line, they wrap rather than running past the card */
        flex-flow: row wrap;
        justify-content: flex-end;
        gap: 0.8rem;
        /* the left region renders nothing when there is nothing to say, so the controls
           hold the right-hand edge themselves rather than relying on a spacer */
        margin-left: auto;

        /* focused after a save when none of its controls can be used; drawn inside, as the card clips around it */
        &:focus-visible {
            outline-offset: -2px;
        }

        button:has(~ button),
        button + button {
            flex-shrink: 1;
            min-width: 0;
            width: 100px;
        }
    }

    ${breakpoints.desktop`
        padding: 0 var(--step-card-gutter) 32px;
        flex-wrap: nowrap;

        .points {
            max-width: 400px;
        }
    `}

    ${props => props.compactDisplay && css`
        && {
            padding: 0 var(--step-card-gutter) var(--step-card-gutter-bottom);
        }

        .step-card-footer-inner {
            padding-top: var(--spacing, 0.8rem);
        }
    `}
`;
