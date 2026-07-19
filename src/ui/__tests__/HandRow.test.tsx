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
    const game = makeGame();
    const hand = makeHand({ seq: 5 });

    render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );

    expect(screen.getByText('#5')).toBeInTheDocument();
  });

  it('renders voided badge when hand is voided', () => {
    const game = makeGame();
    const hand = makeHand({ voided: true });

    render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );

    expect(screen.getByText('VOIDED')).toBeInTheDocument();
  });

  it('does not render voided badge when hand is not voided', () => {
    const game = makeGame();
    const hand = makeHand({ voided: false });

    render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );

    expect(screen.queryByText('VOIDED')).not.toBeInTheDocument();
  });

  it('renders winner name', () => {
    const game = makeGame();
    const hand = makeHand({ winnerId: 'p2' });

    render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );

    expect(screen.getByText('Bob')).toBeInTheDocument();
  });

  it('renders discarder name', () => {
    const game = makeGame();
    const hand = makeHand({ discarderId: 'p3' });

    render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );

    expect(screen.getByText('Carol')).toBeInTheDocument();
  });

  it('renders faan value', () => {
    const game = makeGame();
    const hand = makeHand({ faan: 5 });

    render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );

    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('calls onEdit with hand when Edit button clicked', () => {
    const game = makeGame();
    const hand = makeHand({ id: 'h123', seq: 1 });
    const onEdit = jest.fn();

    render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={onEdit}
        onDelete={() => {}}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /edit/i }));
    expect(onEdit).toHaveBeenCalledWith(hand);
  });

  it('calls onDelete with hand id when Delete button clicked', () => {
    const game = makeGame();
    const hand = makeHand({ id: 'h456' });
    const onDelete = jest.fn();

    render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={() => {}}
        onDelete={onDelete}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith('h456');
  });

  it('applies voided styling when hand is voided', () => {
    const game = makeGame();
    const hand = makeHand({ voided: true });

    const { container } = render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );

    const rowDiv = container.querySelector('div[class*="opacity"]');
    expect(rowDiv).toBeInTheDocument();
  });

  it('does not apply voided styling when hand is not voided', () => {
    const game = makeGame();
    const hand = makeHand({ voided: false });

    const { container } = render(
      <HandRow
        hand={hand}
        game={game}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    );

    const rowDiv = container.firstChild as HTMLElement;
    expect(rowDiv.className).not.toContain('opacity-60');
  });
});
