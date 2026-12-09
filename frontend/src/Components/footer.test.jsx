import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import Footer from './footer';

// Smoke test for the component toolchain: JSX, MUI v4, jsdom and jest-dom matchers.
describe('Footer', () => {
  afterEach(cleanup);

  it('renders the copyright line and the feedback link', () => {
    render(<Footer />);
    expect(screen.getByText(/Copyright/)).toHaveTextContent(String(new Date().getFullYear()));
    expect(screen.getByRole('link', { name: '意見回饋' })).toHaveAttribute('href', 'https://forms.gle/Jp6f3rxkjZe7X5Pt5');
    expect(document.querySelector('a[href="https://github.com/gamerslouis/nctucourse"]')).toBeInTheDocument();
  });
});
