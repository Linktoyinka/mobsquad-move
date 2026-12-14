import type { DetailedHTMLProps, HTMLAttributes } from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'ms-countdown': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        date: string;
        label?: string;
      };
    }
  }
}
