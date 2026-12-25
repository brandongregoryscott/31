import type { Card } from "@31/engine";
import { formatCard, isRedSuit, SUIT_SYMBOLS } from "../format-card";

type MiniCardProps = {
    card: Card;
};

const MiniCard = (props: MiniCardProps) => {
    const { card } = props;

    return (
        <span
            aria-label={formatCard(card)}
            className={isRedSuit(card.suit) ? "mini-card red" : "mini-card"}
            role="img">
            <span>{card.rank}</span>
            <span>{SUIT_SYMBOLS[card.suit]}</span>
        </span>
    );
};

export { MiniCard };
