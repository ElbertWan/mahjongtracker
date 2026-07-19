import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { HandRow } from '../HandRow';
import type { Hand, Game, Player } from '../../domain/types';

function makeGame(overrides?: Partial<Game>): Game {
  const players: [Player, Player, Player, Player] = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Carol' },
    { id: 'p4', name: 'Dave' },
  ];
  return {
    id: 'g1',
    players,
    rateCents: 100,
    minFaan: 3,
    defaultDiscardMode: 'pays-all',
    hands: [],
    createdAt: 1_000_000,
    schemaVersion: 1,
    ...overrides,
  };
}

function makeHand(overrides?: Partial<Hand>): Hand {
  return {
    id: 'h1',
    seq: 1,
    winType: 'self-draw',
    winnerId: 'p1',
    discarderId: null,
    faan: 3,
    discardMode: null,
    createdAt: 1_000_001,
    voided: false,
    ...overrides,
  };
}

describe('HandRow', () => {
  it('renders hand seq number', () => {
    render(<HandRow hand={makeHand({ seq: 5 })} game={makeGame()} />);
    expect(screen.getByText('#5')).toBeInTheDocument();
  });

  it('renders voided badge when hand is voided', () => {
    render(<HandRow hand={makeHand({ voided: true })} game={makeGame()} />);
    expect(screen.getByText('VOIDED')).toBeInTheDocument();
  });

  it('does not render voided badge when hand is not voided', () => {
    render(<HandRow hand={makeHand({ voided: false })} game={makeGame()} />);
    expect(screen.queryByText('VOIDED')).not.toBeInTheDocument();
  });

  it('renders winner name', () => {
    render(<HandRow hand={makeHand({ winnerId: 'p2' })} game={makeGame()} />);
    const detailsSection = screen.getByText('Winner');
    expect(detailsSection.closest('.details')).toHaveTextContent('Bob');
  });

  it('renders faan value', () => {
    render(<HandRow hand={makeHand({ faan: 5 })} game={makeGame()} />);
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('calls onTap when row is clicked', () => {
    const onTap = jest.fn();
    const hand = makeHand();
    render(<HandRow hand={hand} game={makeGame()} onTap={onTap} />);
    fireEvent.click(screen.getByText('#1'));
    expect(onTap).toHaveBeenCalledWith(hand);
  });

  it('renders all 4 player deltas', () => {
    const game = makeGame();
    const hand = makeHand({ seq: 1, winnerId: 'p1', faan: 3 });
    render(<HandRow hand={hand} game={game} />);

    // Self-draw 3 faan at 100 cents/point = 8 points * 100 cents = 800 cents per player
    // Winner gains 2400 (800 * 3), each loser loses 800

    // Verify deltas are shown (should show positive for winner, negative for losers)
    const allText = document.body.textContent || '';
    expect(allText).toContain('+$24.00'); // Winner gains $24
    expect(allText).toContain('-$8.00'); // Losers lose $8

    // Verify all player names appear in delta list
    const deltaList = document.querySelector('.deltaList');
    expect(deltaList).toBeInTheDocument();
    expect(deltaList?.textContent).toContain('Alice');
    expect(deltaList?.textContent).toContain('Bob');
    expect(deltaList?.textContent).toContain('Carol');
    expect(deltaList?.textContent).toContain('Dave');
  });
});
