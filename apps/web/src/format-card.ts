import type { Card, Suit } from "@31/engine";

const SUIT_SYMBOLS: Record<Suit, string> = {
    clubs: "♣",
    diamonds: "♦",
    hearts: "♥",
    spades: "♠",
};

const formatCard = (card: Card) => `${card.rank}${SUIT_SYMBOLS[card.suit]}`;

const isRedSuit = (suit: Suit) => suit === "diamonds" || suit === "hearts";

export { formatCard, isRedSuit, SUIT_SYMBOLS };
